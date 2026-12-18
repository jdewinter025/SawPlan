
/* ========= Affichage des plans de coupe ========= */
const PAL = ['#a8d5c4', '#f2c4a0', '#b9c7ef', '#f0d58c', '#d6b8e6', '#b5dd9a', '#f3b5c0', '#9fd3e6', '#e6c9a8', '#c9d99c', '#c4b8f0', '#f7c99b'];
const pcolor = t => PAL[t % PAL.length];
// Une pièce du générateur de caissons garde son repère devant son nom : « 3-07 Côté gauche »
const pname = t => { const p = state.pieces[t], n = (p && p.name) || `Pièce ${t + 1}`; return p && p.rep && !n.startsWith(p.rep) ? `${p.rep} ${n}` : n; };
// Avec plusieurs listes, chaque pièce est précédée de la lettre de sa liste : « B · DOS (CAISSON) »
const plabel = t => multiList() && state.pieces[t] ? `${listInfo(state.pieces[t].list).letter} · ${pname(t)}` : pname(t);
const pct = (a, b) => b ? fmt(a / b * 100, 1) + ' %' : '–';
const m2 = a => fmt(a / 1e6, 2);
let svgN = 0;

function sheetSVG(g) {
  const s = g.stock, L = s.L, W = s.W, t = +state.params.trim || 0;
  const base = Math.max(L, W) / 42, pad = base * 1.7, id = 'h' + (++svgN);
  const o = [];
  o.push(`<svg viewBox="${-pad} ${-pad} ${L + pad * 1.4} ${W + pad * 1.4}" role="img" aria-label="Plan de coupe du panneau ${L} × ${W} mm">`);
  o.push(`<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="${base * 0.7}" height="${base * 0.7}" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${base * 0.7}" style="stroke:var(--chute)" stroke-width="${base * 0.09}" stroke-opacity=".55"></line></pattern></defs>`);
  o.push(`<text x="${L / 2}" y="${-pad * 0.38}" text-anchor="middle" font-size="${base * 0.85}" style="fill:var(--muted)" font-family="IBM Plex Mono, monospace">${fmt(L)}</text>`);
  o.push(`<text x="${-pad * 0.38}" y="${W / 2}" text-anchor="middle" font-size="${base * 0.85}" style="fill:var(--muted)" font-family="IBM Plex Mono, monospace" transform="rotate(-90 ${-pad * 0.38} ${W / 2})">${fmt(W)}</text>`);
  o.push(`<rect x="0" y="0" width="${L}" height="${W}" style="fill:var(--sheet-trim);stroke:var(--sheet-edge)" stroke-width="${base * 0.08}"></rect>`);
  o.push(`<rect x="${t}" y="${t}" width="${Math.max(0, L - 2 * t)}" height="${Math.max(0, W - 2 * t)}" style="fill:var(--sheet)"></rect>`);
  for (const c of g.chutes) {
    o.push(`<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="url(#${id})"></rect>`);
    const txt = `${fmt(c.w)} × ${fmt(c.h)}`, f = Math.min(base * 0.8, c.w / (txt.length * 0.6 + 1), c.h / 1.8);
    if (f > base * 0.3) o.push(`<text x="${c.x + c.w / 2}" y="${c.y + c.h / 2}" text-anchor="middle" dominant-baseline="central" font-size="${f}" font-style="italic" style="fill:var(--chute)" font-family="IBM Plex Mono, monospace">${txt}</text>`);
  }
  const sw = base * 0.16;
  for (const q of g.parts) {
    const p = state.pieces[q.t] || {}, nm = plabel(q.t), dims = `${fmt(p.L)} × ${fmt(p.W)}`;
    const st = q.suite ? `fil suivi ${q.suite} ${q.rang}/${q.n}` : '';
    o.push(`<g><title>${esc(nm)} – ${dims} mm${q.r ? ' (pivotée)' : ''}${st ? ` – ${st}${(suiteDe(p.suite) || {}).ou ? `, ${suiteDe(p.suite).ou}` : ''}` : ''}</title>`);
    o.push(`<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="${pcolor(q.t)}" stroke="#1b221f" stroke-opacity=".6" stroke-width="${base * 0.05}"></rect>`);
    const hs = sw / 2, x1 = q.x, y1 = q.y, x2 = q.x + q.w, y2 = q.y + q.h;
    const top = [x1, y1 + hs, x2, y1 + hs], bot = [x1, y2 - hs, x2, y2 - hs], lef = [x1 + hs, y1, x1 + hs, y2], rig = [x2 - hs, y1, x2 - hs, y2];
    const [aL, bL, aW, bW] = q.r ? [lef, rig, top, bot] : [top, bot, lef, rig];
    const edges = [];
    if (p.chL >= 1) edges.push(aL); if (p.chL >= 2) edges.push(bL);
    if (p.chW >= 1) edges.push(aW); if (p.chW >= 2) edges.push(bW);
    edges.forEach(e => o.push(`<line x1="${e[0]}" y1="${e[1]}" x2="${e[2]}" y2="${e[3]}" style="stroke:var(--band)" stroke-width="${sw}"></line>`));
    const cands = st ? [[nm, dims, st], [dims, st], [`${q.suite} ${q.rang}/${q.n}`]] : [[nm, dims], [dims], [String(q.t + 1)]];
    for (const lines of cands) {
      const chars = Math.max(...lines.map(l => l.length)) * 0.58 + 0.6, rows = lines.length * 1.25 + 0.4;
      const hz = Math.min(base, q.w / chars, q.h / rows), vt = Math.min(base, q.h / chars, q.w / rows);
      const vert = vt > hz * 1.1, fs = vert ? vt : hz;
      if (fs < base * (lines.length > 1 ? 0.34 : 0.26)) continue;
      const cx = q.x + q.w / 2, cy = q.y + q.h / 2;
      o.push(`<text text-anchor="middle" dominant-baseline="central" font-size="${fs}" fill="#1b221f"${vert ? ` transform="rotate(-90 ${cx} ${cy})"` : ''}>`);
      lines.forEach((l, i) => {
        const y = cy + (i - (lines.length - 1) / 2) * fs * 1.25;
        const bold = lines.length > 1 && i === 0;
        o.push(`<tspan x="${cx}" y="${y}" font-family="${bold ? 'IBM Plex Sans, sans-serif' : 'IBM Plex Mono, monospace'}" font-weight="${bold ? 600 : 400}">${esc(l)}</tspan>`);
      });
      o.push('</text>');
      break;
    }
    o.push('</g>');
  }
  // bandes de fil suivi : un cadre en pointillé autour des pièces débitées l'une après l'autre
  for (const b of g.bands || []) {
    o.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" style="stroke:var(--accent)" stroke-width="${base * 0.12}" stroke-dasharray="${base * 0.5} ${base * 0.3}"><title>Fil suivi ${esc(b.suite)} : une bande, recoupée dans l'ordre</title></rect>`);
  }
  o.push('</svg>');
  return o.join('');
}

function groupList(g) {
  const cnt = new Map();
  g.parts.forEach(q => cnt.set(q.t, (cnt.get(q.t) || 0) + 1));
  const rows = [...cnt.entries()].sort((a, b) => a[0] - b[0]).map(([t, n]) => {
    const p = state.pieces[t] || {};
    return `<tr><td><span class="sw" style="background:${pcolor(t)}"></span>${esc(plabel(t))}</td><td class="n mono">${fmt(p.L)} × ${fmt(p.W)}</td><td class="n">${n}${g.count > 1 ? ` <span class="hint">(${n * g.count})</span>` : ''}</td></tr>`;
  }).join('');
  const ch = g.chutes.slice(0, 6).map(c => `${fmt(c.w)} × ${fmt(c.h)}`).join(' · ');
  return `<table class="list"><thead><tr><th>Pièce</th><th class="n">Dimensions (mm)</th><th class="n">Qté${g.count > 1 ? ' / panneau (total)' : ''}</th></tr></thead><tbody>${rows}</tbody></table>
    ${ch ? `<p class="chutes"><b>Chutes réutilisables :</b> <span class="mono">${ch}</span>${g.chutes.length > 6 ? ' …' : ''}</p>` : ''}`;
}

/* Page 1 du PDF : panneaux à prévoir + liste de débit complète (imprimée seulement) */
function sheetRanges(nums) {
  const a = [...new Set(nums)].sort((x, y) => x - y), out = [];
  for (let i = 0; i < a.length; i++) {
    let j = i;
    while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++;
    out.push(j > i + 1 ? `${a[i]} à ${a[j]}` : j === i + 1 ? `${a[i]}, ${a[j]}` : `${a[i]}`);
    i = j;
  }
  return out.join(', ');
}
function pieceSheets(m) {
  const map = new Map(); let num = 1;
  for (const g of m.groups) {
    const ts = [...new Set(g.parts.map(q => q.t))];
    for (let k = 0; k < g.count; k++) ts.forEach(t => { if (!map.has(t)) map.set(t, []); map.get(t).push(num + k); });
    num += g.count;
  }
  return map;
}
function summaryHTML(R) {
  const stockRows = R.mats.map(m => {
    const by = new Map();
    m.groups.forEach(g => { const k = `${fmt(g.stock.L)} × ${fmt(g.stock.W)}`; by.set(k, (by.get(k) || 0) + g.count); });
    const fmts = [...by.entries()].map(([k, n]) => `${n} × ${k}`).join(' + ') || '–';
    return `<tr><td>${esc(m.mat)}</td><td class="mono">${fmts}</td><td class="n">${m.sheetsN}</td><td class="n">${m2(m.stockArea)} m²</td><td class="n">${pct(m.used, m.stockArea)}</td><td class="n">${m.edge ? fmt(m.edge, 1) + ' m' : '–'}</td></tr>`;
  }).join('');
  let rows = '', totQty = 0, totArea = 0;
  // Regroupement : par liste (A, B…) quand il y en a plusieurs, puis par matériau
  const info = new Map(R.mats.map(m => [m.mat, { where: pieceSheets(m), miss: new Map(m.unplaced), veine: m.veine }]));
  const all = state.pieces.map((p, t) => ({ p, t })).filter(({ p }) => p.L > 0 && p.W > 0 && +p.qty > 0 && info.has(p.mat));
  const line = ({ p, t }) => {
    const { where, miss, veine } = info.get(p.mat);
    totArea += p.L * p.W * p.qty;
    const ch = (p.chL || p.chW) ? `${p.chL ? p.chL + ' L' : ''}${p.chL && p.chW ? ' · ' : ''}${p.chW ? p.chW + ' l' : ''}` : '–';
    const nm = miss.get(t);
    const su = suiteDe(p.suite);
    return `<tr${nm ? ' class="bad"' : ''}><td class="n">${t + 1}</td><td><span class="sw" style="background:${pcolor(t)}"></span>${esc(pname(t))}${su ? ` <span class="hint">· fil suivi ${esc(su.court)}${su.ou ? `, ${esc(su.ou)}` : ''}</span>` : ''}</td><td class="n dim">${fmt(p.L)}</td><td class="n dim">${fmt(p.W)}</td><td class="n qty">${p.qty}</td><td class="c fil">${veine && p.fil ? '→' : '–'}</td><td class="c">${ch}</td><td>${where.has(t) ? 'n° ' + sheetRanges(where.get(t)) : ''}${nm ? `${where.has(t) ? ' · ' : ''}<b>${nm} non placée${nm > 1 ? 's' : ''}</b>` : ''}</td></tr>`;
  };
  const multi = multiList();
  (multi ? state.lists : [null]).forEach((lst, li) => {
    const inList = all.filter(x => !lst || x.p.list === lst.id);
    if (!inList.length) return;
    const lq = sumQty(inList.map(x => x.p));
    totQty += lq;
    if (lst) rows += `${rows ? '<tr class="lgap"><td colspan="8"></td></tr>' : ''}<tr class="lrow"><th colspan="8"><span class="lbadge">${letterOf(li)}</span>${esc(lst.name || 'Liste sans nom')} <span class="cnt">· ${lq} pièce${lq > 1 ? 's' : ''}</span></th></tr>`;
    for (const m of R.mats) {
      const sub = inList.filter(x => x.p.mat === m.mat);
      if (!sub.length) continue;
      const mq = sumQty(sub.map(x => x.p));
      rows += `<tr class="mrow"><th colspan="8">${esc(m.mat)} <span>· ${mq} pièce${mq > 1 ? 's' : ''}</span></th></tr>${sub.map(line).join('')}`;
    }
  });
  return `<div class="psum print-only">
    <h3>Panneaux à prévoir</h3>
    <table class="sum"><thead><tr><th>Matériau</th><th>Format brut</th><th class="n">Panneaux</th><th class="n">Surface</th><th class="n">Utilisation</th><th class="n">Chants</th></tr></thead><tbody>${stockRows}</tbody></table>
    <h3>Liste de débit <span class="hint">· ${totQty} pièces · ${m2(totArea)} m² de pièces finies</span></h3>
    <table class="sum"><thead><tr><th class="n">Rep.</th><th>Désignation</th><th class="n">Long.</th><th class="n">Larg.</th><th class="n">Qté</th><th class="c">Fil</th><th class="c">Chants</th><th>Panneau</th></tr></thead><tbody>${rows}</tbody></table>
  </div>`;
}

function renderResults(R) {
  svgN = 0;
  const box = $('#results');
  const tot = R.mats.reduce((a, m) => ({ sheets: a.sheets + m.sheetsN, used: a.used + m.used, area: a.area + m.stockArea, placed: a.placed + m.placed, total: a.total + m.total, edge: a.edge + m.edge }),
    { sheets: 0, used: 0, area: 0, placed: 0, total: 0, edge: 0 });
  const date = R.at.toLocaleString('fr-BE', { dateStyle: 'short', timeStyle: 'short' });
  const prm = state.params;
  let h = `<div class="res-head">
    <div><p class="eyebrow">Plan de coupe · ${esc(date)}</p><h2>${esc(state.project || 'Plan de coupe')}</h2>
    <p class="hint">Trait de scie ${fmt(prm.kerf, 1)} mm · délignage ${fmt(prm.trim)} mm par bord · cotes en mm</p></div>
    <div class="actions"><button type="button" data-act="labels">Étiquettes…</button>${DESKTOP
      ? `<button type="button" data-act="print">Imprimer</button><button type="button" data-act="pdf">Exporter en PDF</button><button type="button" data-act="xlsx">Exporter le plan (Excel)</button>`
      : LOCAL ? `<button type="button" data-act="print">Imprimer / PDF</button><button type="button" data-act="xlsx">Exporter le plan (Excel)</button>` : ''}</div>
  </div>`;
  if (R.errors.length) h += `<div class="msg err"><b>À corriger dans la liste de débit :</b><ul>${R.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
  if (!R.mats.length) { box.innerHTML = h + `<div class="card empty">Aucune pièce à découper. Complétez la liste de débit puis relancez l'optimisation.</div>`; return; }
  h += `<div class="kpis">
    <div class="kpi"><span class="eyebrow">Panneaux à débiter</span><b>${tot.sheets}</b></div>
    <div class="kpi"><span class="eyebrow">Pièces placées</span><b>${tot.placed}<small> / ${tot.total}</small></b></div>
    <div class="kpi"><span class="eyebrow">Utilisation matière</span><b>${pct(tot.used, tot.area)}</b></div>
    <div class="kpi"><span class="eyebrow">Chute</span><b>${m2(tot.area - tot.used)}<small> m²</small></b></div>
    <div class="kpi"><span class="eyebrow">Chants à plaquer</span><b>${fmt(tot.edge, 1)}<small> m</small></b></div>
  </div>
  ${summaryHTML(R)}
  <div class="legend"><span><i style="background:var(--sheet-trim)"></i>Délignage</span><span><i style="background:repeating-linear-gradient(45deg,var(--chute) 0 2px,transparent 2px 6px)"></i>Chute réutilisable (cotée)</span><span><i style="background:var(--band);height:4px"></i>Chant plaqué</span></div>`;
  for (const m of R.mats) {
    const sizes = [...new Set(m.groups.map(g => `${fmt(g.stock.L)} × ${fmt(g.stock.W)}`))].join(', ');
    h += `<section class="card mat${m === R.mats[0] ? ' first' : ''}"><div class="mat-head"><h3>${esc(m.mat)}</h3><div class="stats">
      <span><b>${m.sheetsN}</b> panneau${m.sheetsN > 1 ? 'x' : ''} ${sizes ? `(${sizes})` : ''}</span>
      <span>Utilisation <b>${pct(m.used, m.stockArea)}</b></span>
      <span>Surface brute <b>${m2(m.stockArea)} m²</b></span>
      ${m.edge ? `<span>Chants <b>${fmt(m.edge, 1)} m</b></span>` : ''}
      ${m.veine ? '<span>Fil dans la longueur du panneau</span>' : ''}</div></div>`;
    const nw = (m.notes || []).filter(n => n.warn), no = (m.notes || []).filter(n => !n.warn);
    if (nw.length) h += `<div class="msg warn"><b>Fil suivi</b><ul>${nw.map(n => `<li>${esc(n.txt)}</li>`).join('')}</ul></div>`;
    if (no.length) h += `<p class="hint suites">Fil suivi : ${no.map(n => esc(n.txt)).join(' · ')}</p>`;
    if (m.unplaced.length) h += `<div class="msg warn"><b>${m.unplaced.reduce((a, u) => a + u[1], 0)} pièce(s) non placée(s)</b> : trop grandes pour le panneau (délignage compris) ou stock épuisé.<ul>${m.unplaced.map(([t, n]) => `<li>${n} × ${esc(plabel(t))} (${fmt(state.pieces[t].L)} × ${fmt(state.pieces[t].W)})</li>`).join('')}</ul></div>`;
    let num = 1;
    for (const g of m.groups) {
      const label = g.count > 1 ? `Panneaux ${num} à ${num + g.count - 1}` : `Panneau ${num}`;
      num += g.count;
      h += `<div class="sheet"><div><div class="sheet-title"><h3>${label}</h3>${g.count > 1 ? `<span class="times">× ${g.count}</span>` : ''}
        <span class="hint mono">${fmt(g.stock.L)} × ${fmt(g.stock.W)}</span><span class="pill">${pct(g.used, g.area)} utilisé</span></div>
        <div class="svgbox">${sheetSVG(g)}</div></div><div>${groupList(g)}</div></div>`;
    }
    h += `</section>`;
  }
  box.innerHTML = h;
}

function exportPlan() {
  if (!lastResult) return;
  const rows = [['Matériau', 'Panneau n°', 'Répétitions', 'Panneau brut (mm)', 'Pièce', 'Longueur', 'Largeur', 'Qté par panneau', 'Qté totale', 'Liste']];
  for (const m of lastResult.mats) {
    let num = 1;
    for (const g of m.groups) {
      const cnt = new Map(); g.parts.forEach(q => cnt.set(q.t, (cnt.get(q.t) || 0) + 1));
      const lab = g.count > 1 ? `${num} à ${num + g.count - 1}` : `${num}`;
      for (const [t, n] of cnt) { const p = state.pieces[t]; rows.push([m.mat, lab, g.count, `${g.stock.L} × ${g.stock.W}`, pname(t), p.L, p.W, n, n * g.count, listInfo(p.list).letter + ' · ' + listInfo(p.list).name]); }
      num += g.count;
    }
  }
  const sum = [['Matériau', 'Panneaux', 'Utilisation (%)', 'Surface brute (m²)', 'Chute (m²)', 'Chants (m)']].concat(
    lastResult.mats.map(m => [m.mat, m.sheetsN, +(m.used / m.stockArea * 100 || 0).toFixed(1), +(m.stockArea / 1e6).toFixed(2), +((m.stockArea - m.used) / 1e6).toFixed(2), +m.edge.toFixed(2)]));
  downloadXlsx([['Résumé', sum, [28, 10, 14, 18, 12, 12]], ['Plan de coupe', rows, [26, 12, 12, 18, 28, 10, 10, 15, 11, 26]]], `${slug()} - plan de coupe.xlsx`);
}

/* ========= Lancement ========= */
let running = false;
function clearResults() {
  lastResult = null; $('#stale').hidden = true;
  $('#results').innerHTML = `<div class="card empty">Les plans de coupe apparaîtront ici. Complétez la liste de débit puis cliquez sur « Optimiser la découpe ».</div>`;
}
async function runOptimize(quick, scroll) {
  if (running) return; running = true;
  const btn = $('#btnRun'), bar = $('#progress'), fill = bar.firstElementChild;
  btn.disabled = true; btn.textContent = 'Calcul en cours…'; bar.hidden = false; fill.style.width = '0%';
  try {
    await new Promise(r => setTimeout(r, 20));
    const { jobs, errors } = buildJobs();
    const budget = quick ? 0 : ({ fast: 0, normal: 1000, deep: 5000 }[state.params.level] ?? 1000);
    const totalItems = jobs.reduce((a, j) => a + j.items.length, 0) || 1;
    const t0 = performance.now(), est = budget + 250 * jobs.length;
    const tick = () => { fill.style.width = Math.min(97, (performance.now() - t0) / est * 100) + '%'; return new Promise(r => setTimeout(r, 0)); };
    const out = [];
    for (const job of jobs) {
      if (!job.stocks.length) { errors.push(`« ${job.mat} » : aucun panneau brut utilisable (dimensions manquantes ou délignage trop grand).`); continue; }
      const res = await optimizeJob(job, budget * job.items.length / totalItems, tick);
      out.push(finalize(job, res));
    }
    lastResult = { mats: out, errors, at: new Date() };
    fill.style.width = '100%';
    renderResults(lastResult);
    $('#stale').hidden = true;
    if (scroll) $('#results').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  } catch (e) {
    console.error(e);
    $('#results').innerHTML = `<div class="msg err">Erreur pendant le calcul : ${esc(e.message)}</div>`;
  } finally {
    running = false; btn.disabled = false; btn.textContent = 'Optimiser la découpe';
    setTimeout(() => { bar.hidden = true; }, 400);
  }
}

/* ========= Démarrage ========= */
document.querySelectorAll('.local-only').forEach(el => { el.hidden = !LOCAL; });
bindInputs(); bindFiles(); renderAll();
$('#btnRun').onclick = () => runOptimize(false, true);
function needPlan() {
  if (lastResult) return true;
  $('#results').insertAdjacentHTML('afterbegin', `<div class="msg warn">Lancez d'abord l'optimisation pour obtenir un plan de coupe.</div>`);
  return false;
}
function doPrint() { if (!needPlan()) return; if (DESKTOP) window.opticoupe.print({ kind: 'plan' }); else window.print(); }
async function doPDF() {
  if (!needPlan() || !DESKTOP) return;
  try { await window.opticoupe.exportPDF(`${slug()} - plan de coupe.pdf`, { kind: 'plan', project: state.project }); }
  catch (e) { $('#results').insertAdjacentHTML('afterbegin', `<div class="msg err">Export PDF impossible : ${esc(e.message)}</div>`); }
}
$('#results').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  if (b.dataset.act === 'print') doPrint();
  if (b.dataset.act === 'pdf') doPDF();
  if (b.dataset.act === 'xlsx') exportPlan();
  if (b.dataset.act === 'labels') openLabels();
});
$('#btnLabels').onclick = () => openLabels();
initLabels();
if (DESKTOP && window.opticoupe.onMenu) window.opticoupe.onMenu(a => {
  if (!$('#labelEditor').hidden) {
    if (a === 'print') outputLabels(false); else if (a === 'pdf') outputLabels(true);
    return;
  }
  if (a === 'print') doPrint();
  else if (a === 'pdf') doPDF();
  else if (a === 'labels') openLabels();
  else if (a === 'run') runOptimize(false, true);
});
if (state.pieces.some(p => p.L > 0 && p.W > 0)) runOptimize(true); else clearResults();
// Envois d'Aleker : celui qui a lancé le programme, puis ceux qui arrivent fenêtre ouverte
if (DESKTOP && window.opticoupe.alekerPending) {
  window.opticoupe.onAleker(pl => importAleker(pl));
  window.opticoupe.alekerPending().then(pl => importAleker(pl));
}
