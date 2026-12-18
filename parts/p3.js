
/* ========= Optimisation : placement guillotine, plusieurs heuristiques + recherche locale =========
   Chaque pièce est gonflée du trait de scie ; la zone utile du panneau = dimension - 2 x délignage + trait.
   Chaque placement découpe le rectangle libre par une coupe traversante : le plan reste réalisable
   à la scie à panneaux (coupes de bord à bord). */
function buildJobs() {
  const k = +state.params.kerf || 0, t = +state.params.trim || 0;
  const errors = [], byMat = new Map(), known = mats();
  state.pieces.forEach((p, idx) => {
    const q = +p.qty || 0;
    if (!q) return;
    const nm = p.name || `pièce ${idx + 1}`;
    if (!(p.L > 0 && p.W > 0)) { errors.push(`Ligne ${idx + 1} (${nm}) : longueur ou largeur manquante, ligne ignorée.`); return; }
    if (!known.includes(p.mat)) { errors.push(`Ligne ${idx + 1} (${nm}) : matériau « ${p.mat || 'non choisi'} » absent des panneaux bruts, ligne ignorée.`); return; }
    if (!byMat.has(p.mat)) byMat.set(p.mat, []);
    byMat.get(p.mat).push({ p, idx });
  });
  const jobs = [];
  for (const [mat, list] of byMat) {
    const stocks = state.panels
      .filter(s => s.mat.trim() === mat && s.L > 0 && s.W > 0)
      .map(s => ({ L: s.L, W: s.W, veine: s.veine, qty: (s.qty === '' || !(+s.qty > 0)) ? Infinity : +s.qty, uw: s.L - 2 * t + k, uh: s.W - 2 * t + k }))
      .filter(s => s.uw > k && s.uh > k);
    const veine = stocks.some(s => s.veine);
    const items = [], notes = [];
    const seule = (p, idx, n) => { for (let i = 0; i < n; i++) items.push({ t: idx, w: p.L + k, h: p.W + k, rot: !(veine && p.fil) }); };
    // Suites de fil (générateur de caissons) : les façades d'une colonne, de bas en haut, débitées dans la même bande
    const suites = new Map();
    list.forEach(({ p, idx }) => {
      const s = suiteDe(p.suite);
      if (!s) { seule(p, idx, p.qty); return; }
      const cle = `${p.list}|${s.nom}`;
      if (!suites.has(cle)) suites.set(cle, { nom: s.nom, n: s.n, rangs: [] });
      suites.get(cle).rangs.push({ p, idx, rang: s.rang });
    });
    bandesDeFil(suites, stocks, k, veine, items, notes, seule, mat);
    jobs.push({ mat, stocks, items, veine, notes });
  }
  return { jobs, errors };
}

/* Une suite complète (rangs 1 à n, un seul de chaque) devient des BANDES : les pièces bout à bout dans le sens du fil
   (longueur du panneau), dans l'ordre, un trait de scie entre deux ; la bande est placée comme une seule pièce, sans
   pivoter, puis recoupée. Une bande plus longue que le panneau est partagée en bandes qui y tiennent. Sans panneau
   veiné, le fil ne compte pas : chaque pièce est placée seule. */
function bandesDeFil(suites, stocks, k, veine, items, notes, seule, mat) {
  const maxL = Math.max(0, ...stocks.map(s => s.uw)), maxW = Math.max(0, ...stocks.map(s => s.uh));
  const ignorees = [];
  for (const su of suites.values()) {
    const rs = su.rangs.sort((a, b) => a.rang - b.rang);
    const complete = rs.length >= 2 && rs.length === su.n && rs.every((r, i) => r.rang === i + 1) && rs.every(r => r.p.fil);
    if (!veine || !complete) {
      rs.forEach(r => seule(r.p, r.idx, r.p.qty));
      if (veine) notes.push({ warn: true, txt: `Suite ${su.nom} incomplète (rangs ${rs.map(r => r.rang).join(', ')} sur ${su.n}) ou fil décoché : pièces placées séparément.` });
      else ignorees.push(su.nom);
      continue;
    }
    const q = Math.min(...rs.map(r => +r.p.qty || 0));
    rs.forEach(r => { if (r.p.qty > q) seule(r.p, r.idx, r.p.qty - q); });
    // partage en bandes qui tiennent dans la longueur utile du plus grand panneau
    const bandes = []; let cur = [], lg = 0;
    for (const r of rs) {
      const l = r.p.L + k;
      if (cur.length && lg + l > maxL) { bandes.push(cur); cur = []; lg = 0; }
      cur.push(r); lg += l;
    }
    if (cur.length) bandes.push(cur);
    for (let i = 0; i < q; i++) {
      for (const b of bandes) {
        if (b.length === 1) { seule(b[0].p, b[0].idx, 1); continue; }
        items.push({ t: b[0].idx, w: b.reduce((a, r) => a + r.p.L + k, 0), h: Math.max(...b.map(r => r.p.W)) + k, rot: false,
          suite: su.nom, parts: b.map(r => ({ t: r.idx, L: r.p.L, W: r.p.W, rang: r.rang, n: su.n })) });
      }
    }
    const total = rs.reduce((a, r) => a + r.p.L, 0) + (rs.length - 1) * k;
    if (bandes.length > 1) {
      notes.push({ warn: true, txt: `Suite ${su.nom} : ${fmt(total)} mm bout à bout, plus long que le panneau — partagée en ${bandes.length} bandes (${bandes.map(b => b.map(r => r.rang).join('-')).join(' / ')}).` });
    } else if (Math.max(...rs.map(r => r.p.W)) + k > maxW) {
      notes.push({ warn: true, txt: `Suite ${su.nom} : trop large pour le panneau.` });
    } else {
      notes.push({ warn: false, txt: `Suite ${su.nom} (${rs.length} pièces, ${fmt(total)} mm) : une bande${q > 1 ? ` × ${q}` : ''}, pièces dans l'ordre ${rs.map(r => r.rang).join(' → ')}, bout à bout, sans en retourner aucune.` });
    }
  }
  if (ignorees.length) notes.push({ warn: true, txt: `Fil suivi ignoré (suite${ignorees.length > 1 ? 's' : ''} ${ignorees.join(', ')}) : le panneau « ${mat} » n'est pas veiné. Cochez « Veiné » dans les panneaux bruts pour débiter les façades d'une colonne dans la même bande.` });
}

function pack(order, stocks, ch, sp, minSide) {
  const left = stocks.map(s => s.qty);
  const sheets = [], unplaced = [];
  for (const it of order) {
    let best = null, b1 = Infinity, b2 = Infinity;
    const consider = (sh, fi, f, w, h, r) => {
      if (w > f.w || h > f.h) return;
      const dw = f.w - w, dh = f.h - h;
      let s1, s2;
      if (ch === 0) { s1 = f.w * f.h - w * h; s2 = Math.min(dw, dh); }      // meilleure surface
      else if (ch === 1) { s1 = Math.min(dw, dh); s2 = Math.max(dw, dh); } // meilleur petit côté
      else { s1 = Math.max(dw, dh); s2 = Math.min(dw, dh); }               // meilleur grand côté
      if (s1 < b1 || (s1 === b1 && s2 < b2)) { b1 = s1; b2 = s2; best = { sh, fi, w, h, r }; }
    };
    const scan = sh => {
      const fr = sh.free;
      for (let i = 0; i < fr.length; i++) {
        consider(sh, i, fr[i], it.w, it.h, false);
        if (it.rot && it.w !== it.h) consider(sh, i, fr[i], it.h, it.w, true);
      }
    };
    for (const sh of sheets) scan(sh);
    if (!best) {
      let si = -1;
      for (let j = 0; j < stocks.length; j++) {
        const s = stocks[j];
        if (left[j] > 0 && ((it.w <= s.uw && it.h <= s.uh) || (it.rot && it.h <= s.uw && it.w <= s.uh))) { si = j; break; }
      }
      if (si < 0) { unplaced.push(it); continue; }
      left[si]--;
      const sh = { s: si, free: [{ x: 0, y: 0, w: stocks[si].uw, h: stocks[si].uh }], dead: [], placed: [], used: 0 };
      sheets.push(sh); scan(sh);
    }
    place(best, it, sp, minSide);
  }
  return { sheets, unplaced };
}

function place(b, it, sp, minSide) {
  const { sh, fi, w, h, r } = b, f = sh.free[fi];
  sh.placed.push({ x: f.x, y: f.y, w, h, r, t: it.t, parts: it.parts, suite: it.suite });
  sh.used += w * h;
  const dw = f.w - w, dh = f.h - h;
  let hz; // true : coupe traversante dans le sens de la longueur du rectangle libre
  switch (sp) {
    case 0: hz = dw <= dh; break;
    case 1: hz = dw > dh; break;
    case 2: hz = f.w <= f.h; break;
    case 3: hz = f.w > f.h; break;
    case 4: hz = w * dh > dw * h; break;
    case 5: hz = w * dh <= dw * h; break;
    case 6: hz = true; break;   // bandes sur la longueur, puis tronçonnage
    default: hz = false;        // bandes sur la largeur
  }
  const a = hz ? { x: f.x, y: f.y + h, w: f.w, h: dh } : { x: f.x + w, y: f.y, w: dw, h: f.h };
  const c = hz ? { x: f.x + w, y: f.y, w: dw, h } : { x: f.x, y: f.y + h, w, h: dh };
  sh.free.splice(fi, 1);
  for (const n of [a, c]) {
    if (n.w <= 0 || n.h <= 0) continue;
    if (n.w < minSide || n.h < minSide) sh.dead.push(n); else sh.free.push(n);
  }
}

function score(res, stocks) {
  let area = 0, f2 = 0, maxFree = 0;
  for (const sh of res.sheets) {
    const s = stocks[sh.s], fill = sh.used / (s.uw * s.uh);
    area += s.L * s.W; f2 += fill * fill;
    for (const f of sh.free) if (f.w * f.h > maxFree) maxFree = f.w * f.h;
  }
  // moins de pièces non placées, moins de surface brute, moins de panneaux, panneaux bien remplis, grande chute
  return [res.unplaced.length, area, res.sheets.length, -f2, -maxFree];
}
function better(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] < b[i] - 1e-9) return true;
    if (a[i] > b[i] + 1e-9) return false;
  }
  return false;
}
const SORTS = [
  (a, b) => b.w * b.h - a.w * a.h || b.w - a.w || a.t - b.t,
  (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h || a.t - b.t,
  (a, b) => (b.w + b.h) - (a.w + a.h) || b.w - a.w || a.t - b.t,
  (a, b) => b.w - a.w || b.h - a.h || a.t - b.t,
  (a, b) => b.h - a.h || b.w - a.w || a.t - b.t,
  (a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h) || Math.max(b.w, b.h) - Math.max(a.w, a.h) || a.t - b.t,
];

async function optimizeJob(job, budgetMs, tick) {
  const { stocks, items } = job;
  if (!items.length || !stocks.length) return { sheets: [], unplaced: items.slice() };
  const minSide = Math.min(...items.map(i => Math.min(i.w, i.h)));
  let best = null, bestS = null, cfg = null, lastYield = performance.now();
  const consider = (order, ch, sp) => {
    const r = pack(order, stocks, ch, sp, minSide), s = score(r, stocks);
    if (!best || better(s, bestS)) { best = r; bestS = s; cfg = { order, ch, sp }; }
  };
  const breathe = async () => { if (performance.now() - lastYield > 40) { await tick(); lastYield = performance.now(); } };
  for (const so of SORTS) {
    const order = items.slice().sort(so);
    for (let ch = 0; ch < 3; ch++) for (let sp = 0; sp < 8; sp++) { consider(order, ch, sp); await breathe(); }
  }
  const end = performance.now() + budgetMs, n = items.length;
  while (n > 1 && performance.now() < end) {
    const order = cfg.order.slice();
    const swaps = 1 + Math.floor(Math.random() * Math.max(1, n / 8));
    const reach = Math.max(2, Math.floor(n / 4));
    for (let s = 0; s < swaps; s++) {
      const i = Math.floor(Math.random() * n);
      const j = Math.min(n - 1, Math.max(0, i + Math.round((Math.random() - 0.5) * 2 * reach)));
      const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    const ch = Math.random() < 0.6 ? cfg.ch : Math.floor(Math.random() * 3);
    const sp = Math.random() < 0.6 ? cfg.sp : Math.floor(Math.random() * 8);
    consider(order, ch, sp);
    await breathe();
  }
  return best;
}

/* Mise en forme du résultat : coordonnées réelles, chutes, regroupement des plans identiques */
function finalize(job, res) {
  const k = +state.params.kerf || 0, t = +state.params.trim || 0, minC = +state.params.minChute || 0;
  const sheets = res.sheets.map(sh => {
    const s = job.stocks[sh.s];
    // une bande de fil suivi est recoupée en ses pièces, bout à bout dans l'ordre (rang 1 au début de la bande)
    const parts = sh.placed.flatMap(pl => {
      if (!pl.parts) return [{ x: t + pl.x, y: t + pl.y, w: pl.w - k, h: pl.h - k, r: pl.r, t: pl.t }];
      let x = t + pl.x;
      return pl.parts.map(q => { const o = { x, y: t + pl.y, w: q.L, h: q.W, r: false, t: q.t, suite: pl.suite, rang: q.rang, n: q.n }; x += q.L + k; return o; });
    });
    const bands = sh.placed.filter(pl => pl.parts).map(pl => ({ x: t + pl.x, y: t + pl.y, w: pl.w - k, h: pl.h - k, suite: pl.suite }));
    const used = parts.reduce((a, q) => a + q.w * q.h, 0);
    const chutes = [...sh.free, ...sh.dead]
      .map(f => ({ x: t + f.x, y: t + f.y, w: Math.round(f.w - k), h: Math.round(f.h - k) }))
      .filter(c => c.w >= minC && c.h >= minC && c.w > 0 && c.h > 0)
      .sort((a, b) => b.w * b.h - a.w * a.h);
    const sig = sh.s + '|' + parts.map(p => `${p.x},${p.y},${p.w},${p.h},${p.t}`).sort().join(';');
    return { stock: s, parts, bands, chutes, used, area: s.L * s.W, sig };
  });
  const groups = [], bySig = new Map();
  for (const sh of sheets) {
    const g = bySig.get(sh.sig);
    if (g) g.count++; else { const ng = { ...sh, count: 1 }; bySig.set(sh.sig, ng); groups.push(ng); }
  }
  const unplaced = new Map();
  res.unplaced.forEach(it => (it.parts || [it]).forEach(q => unplaced.set(q.t, (unplaced.get(q.t) || 0) + 1)));
  const edge = state.pieces.reduce((a, p) => p.mat === job.mat && p.L > 0 && p.W > 0 ? a + (+p.qty || 0) * (p.chL * p.L + p.chW * p.W) : a, 0) / 1000;
  return {
    mat: job.mat, veine: job.veine, groups, sheetsN: sheets.length,
    used: sheets.reduce((a, s) => a + s.used, 0), stockArea: sheets.reduce((a, s) => a + s.area, 0),
    placed: sheets.reduce((a, s) => a + s.parts.length, 0), total: job.items.reduce((a, it) => a + (it.parts ? it.parts.length : 1), 0),
    unplaced: [...unplaced.entries()], edge, notes: job.notes || [],
  };
}
