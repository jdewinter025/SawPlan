
/* ========= Éditeur d'étiquettes ========= */
const LBL_KEY = 'opticoupe.etiquettes.v1';
const MM = 96 / 25.4; // px par mm à l'écran
const PRESETS = {
  'a4-3x8': { t: 'Planche A4 · 3 × 8 · 70 × 37 mm', w: 70, h: 37, cols: 3, rows: 8, gx: 0, gy: 0 },
  'a4-3x7': { t: 'Planche A4 · 3 × 7 · 70 × 42,3 mm', w: 70, h: 42.3, cols: 3, rows: 7, gx: 0, gy: 0 },
  'a4-2x7': { t: 'Planche A4 · 2 × 7 · 99,1 × 38,1 mm', w: 99.1, h: 38.1, cols: 2, rows: 7, gx: 2.5, gy: 0 },
  'a4-2x4': { t: 'Planche A4 · 2 × 4 · 105 × 74 mm', w: 105, h: 74, cols: 2, rows: 4, gx: 0, gy: 0 },
  'roll-100x50': { t: "Imprimante d'étiquettes · 100 × 50 mm", w: 100, h: 50, roll: true },
  'roll-62x29': { t: "Imprimante d'étiquettes · 62 × 29 mm", w: 62, h: 29, roll: true },
  'custom': { t: 'Personnalisé…' },
};
const SIZES = [['s', 'Petit'], ['m', 'Moyen'], ['l', 'Grand'], ['xl', 'Très grand']];
const FIELDS = {
  // Pièce du générateur de caissons : son repère précédé de la lettre de la liste (« A · 3-07 »), en grand
  rep: { t: 'Repère de la pièce (A · 3-07)', v: l => l.p.rep ? `${listInfo(l.p.list).letter} · ${l.p.rep}` : '' },
  name: { t: 'Désignation', wrap: true, v: l => l.p.name || `Pièce ${l.t + 1}` },
  dims: { t: 'Dimensions L × l', mono: true, v: l => `${fmt(l.p.L)} × ${fmt(l.p.W)}` },
  list: { t: 'Liste (A, B…)', v: l => multiList() ? (({ letter, name }) => `${letter} · ${name}`)(listInfo(l.p.list)) : '' },
  mat: { t: 'Matériau', v: l => l.p.mat },
  project: { t: 'Chantier', v: () => state.project },
  sheet: { t: 'N° de panneau', v: l => l.sheet ? `Panneau ${l.sheet}/${l.sheets}` : '' },
  piece: { t: 'N° de pièce', v: l => l.line ? `Qté ${l.n}` : `Pièce ${l.i}/${l.n}` },
  chants: { t: 'Chants (en texte)', v: l => (l.p.chL || l.p.chW) ? `Chants : ${l.p.chL} long. · ${l.p.chW} larg.` : 'Sans chant' },
  ref: { t: 'Repère (n° de ligne)', v: l => `Rep. ${l.t + 1}` },
  cn: { t: 'Programmes CN (face en dessus)', wrap: true, v: l => l.p.cn || '' },
  // façade d'une colonne débitée avec les autres dans la même bande (générateur de caissons, SawPlan 2.2.0)
  suite: { t: 'Fil suivi (S1 · 1/2 · en bas)', v: l => (s => s ? `Fil suivi ${s.nom} · ${s.rang}/${s.n}${s.ou ? ` · ${s.ou}` : ''}` : '')(suiteDe(l.p.suite)) },
  date: { t: 'Date', v: () => new Date().toLocaleDateString('fr-BE') },
  free: { t: 'Texte libre', v: () => labelCfg.free },
};
const LBL_DEFAULT = {
  format: 'a4-3x8', custom: { w: 70, h: 37, cols: 3, rows: 8, gx: 0, gy: 0, roll: false },
  skip: 1, pad: 2, offX: 0, offY: 0,
  fields: [
    { k: 'rep', on: true, size: 'xl', bold: true },
    { k: 'name', on: true, size: 'l', bold: true },
    { k: 'dims', on: true, size: 'l', bold: true },
    { k: 'suite', on: true, size: 'm', bold: true },
    { k: 'cn', on: true, size: 's', bold: true },
    { k: 'list', on: true, size: 'm', bold: true },
    { k: 'mat', on: true, size: 's', bold: false },
    { k: 'project', on: true, size: 's', bold: false },
    { k: 'sheet', on: true, size: 's', bold: false },
    { k: 'piece', on: false, size: 's', bold: false },
    { k: 'chants', on: false, size: 's', bold: false },
    { k: 'ref', on: false, size: 's', bold: false },
    { k: 'date', on: false, size: 's', bold: false },
    { k: 'free', on: false, size: 's', bold: false },
  ],
  free: '', diagram: true, border: false, align: 'left', mat: '', order: 'plan', per: 'piece',
  bars: true, barColor: '#2b3a8f', barW: 2.5,
};
const clone = o => JSON.parse(JSON.stringify(o));
function loadLabelCfg() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(LBL_KEY) || 'null'); } catch (e) {}
  const d = clone(LBL_DEFAULT);
  if (!c || typeof c !== 'object') return d;
  const out = Object.assign(d, c, { custom: Object.assign(d.custom, c.custom || {}) });
  const known = new Set();
  out.fields = (Array.isArray(c.fields) ? c.fields : []).filter(f => FIELDS[f.k] && !known.has(f.k) && known.add(f.k))
    .map(f => ({ k: f.k, on: !!f.on, size: SIZES.some(s => s[0] === f.size) ? f.size : 's', bold: !!f.bold }));
  // Nouvelle information ajoutée depuis la dernière utilisation : placée à son rang par défaut
  LBL_DEFAULT.fields.forEach((f, di) => {
    if (known.has(f.k)) return;
    const prev = LBL_DEFAULT.fields.slice(0, di).map(x => x.k).reverse().find(k => out.fields.some(x => x.k === k));
    const at = prev ? out.fields.findIndex(x => x.k === prev) + 1 : 0;
    out.fields.splice(at, 0, { ...f });
  });
  if (!PRESETS[out.format]) out.format = 'a4-3x8';
  return out;
}
let labelCfg = loadLabelCfg();
function saveLabelCfg() { try { localStorage.setItem(LBL_KEY, JSON.stringify(labelCfg)); } catch (e) {} }

/* Géométrie du support (mm) */
function labelGeom() {
  const c = labelCfg, f = c.format === 'custom' ? c.custom : PRESETS[c.format];
  const w = Math.max(10, +f.w || 10), h = Math.max(10, +f.h || 10);
  if (f.roll) return { roll: true, pw: w, ph: h, w, h, cols: 1, rows: 1, gx: 0, gy: 0, x0: 0, y0: 0 };
  const cols = Math.max(1, Math.min(10, Math.round(+f.cols || 1))), rows = Math.max(1, Math.min(30, Math.round(+f.rows || 1)));
  const gx = Math.max(0, +f.gx || 0), gy = Math.max(0, +f.gy || 0);
  const x0 = (210 - cols * w - (cols - 1) * gx) / 2 + (+c.offX || 0);
  const y0 = (297 - rows * h - (rows - 1) * gy) / 2 + (+c.offY || 0);
  return { roll: false, pw: 210, ph: 297, w, h, cols, rows, gx, gy, x0, y0 };
}

/* Liste des étiquettes, dans l'ordre du plan (panneau par panneau) ou de la liste */
function buildLabels() {
  const c = labelCfg, useMat = m => !c.mat || c.mat === m;
  const useList = t => !c.list || (state.pieces[t] && state.pieces[t].list === c.list);
  let out = [];
  if (lastResult) {
    for (const m of lastResult.mats) {
      if (!useMat(m.mat)) continue;
      let num = 1;
      for (const g of m.groups) {
        const parts = g.parts.slice().sort((a, b) => a.y - b.y || a.x - b.x);
        for (let k = 0; k < g.count; k++) for (const q of parts) out.push({ t: q.t, sheet: num + k, sheets: m.sheetsN });
        num += g.count;
      }
      for (const [t, n] of m.unplaced) for (let i = 0; i < n; i++) out.push({ t, sheet: 0, sheets: m.sheetsN });
    }
  } else {
    state.pieces.forEach((p, t) => {
      if (!(p.L > 0 && p.W > 0) || !useMat(p.mat)) return;
      for (let i = 0; i < (+p.qty || 0); i++) out.push({ t, sheet: 0, sheets: 0 });
    });
  }
  out = out.filter(l => state.pieces[l.t] && useList(l.t));
  const cnt = {};
  out.forEach(l => { cnt[l.t] = (cnt[l.t] || 0) + 1; l.i = cnt[l.t]; });
  out.forEach(l => { l.n = cnt[l.t]; l.p = state.pieces[l.t]; });
  if (c.order === 'list') out.sort((a, b) => a.t - b.t || a.i - b.i);
  if (c.per === 'line') {
    const seen = new Set();
    out = out.filter(l => !seen.has(l.t) && seen.add(l.t)).map(l => ({ ...l, line: true, sheet: 0 }));
    if (c.order === 'list') out.sort((a, b) => a.t - b.t);
  }
  return out;
}

/* Schéma : pièce à l'échelle (longueur à l'horizontale), chants en trait épais, flèche du fil */
function diagramSVG(p) {
  const veine = state.panels.some(s => s.mat.trim() === p.mat && s.veine);
  const a = (p.L || 1) / (p.W || 1);
  let rw = 80, rh = 80;
  if (a >= 1) rh = Math.max(16, 80 / a); else rw = Math.max(16, 80 * a);
  const x = (100 - rw) / 2, y = (100 - rh) / 2, sw = 6, o = sw / 2;
  const ln = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${sw}"/>`;
  let s = `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="#fff" stroke="#000" stroke-width="1.6"/>`;
  if (p.chL >= 1) s += ln(x, y + o, x + rw, y + o);
  if (p.chL >= 2) s += ln(x, y + rh - o, x + rw, y + rh - o);
  if (p.chW >= 1) s += ln(x + o, y, x + o, y + rh);
  if (p.chW >= 2) s += ln(x + rw - o, y, x + rw - o, y + rh);
  if (veine && p.fil) {
    const cy = y + rh / 2, x1 = x + rw * 0.2, x2 = x + rw * 0.8;
    s += `<line x1="${x1}" y1="${cy}" x2="${x2 - 7}" y2="${cy}" stroke="#000" stroke-width="1.8"/><path d="M${x2} ${cy} l-8 -4.5 v9 z" fill="#000"/>`;
  }
  return s + '</svg>';
}

function labelHTML(l, g, x, y) {
  const c = labelCfg;
  // En mode « une étiquette par ligne », la quantité est toujours affichée.
  const lines = c.fields.filter(f => f.on || (l.line && f.k === 'piece')).map(f => {
    const F = FIELDS[f.k], v = F.v(l);
    return v ? `<div class="f ${f.size}${f.bold ? ' b' : ''}${F.mono ? ' mono' : ''}${F.wrap ? ' two' : ''}">${esc(v)}</div>` : '';
  }).join('');
  const pad = Math.max(0, Math.min(10, +c.pad || 0));
  const dw = Math.min((g.h - 2 * pad) * 1.3, (g.w - 2 * pad) * 0.36);
  const dia = c.diagram && dw > 4 ? `<div class="dia" style="width:${dw.toFixed(2)}mm">${diagramSVG(l.p)}</div>` : '';
  // L'étiquette représente la pièce, longueur à l'horizontale : une barre sur chaque bord qui reçoit un chant.
  // Haut / bas = chants sur les longueurs, gauche / droite = chants sur les largeurs.
  const p = l.p, col = /^#[0-9a-f]{6}$/i.test(c.barColor) ? c.barColor : '#2b3a8f';
  const bw = Math.max(0.5, Math.min(8, +c.barW || 2.5));
  const has = { top: c.bars && p.chL >= 1, bottom: c.bars && p.chL >= 2, left: c.bars && p.chW >= 1, right: c.bars && p.chW >= 2 };
  const edge = s => has[s] ? `border-${s}:${bw}mm solid ${col}` : (c.border ? `border-${s}:0.25mm solid #000` : `border-${s}:0`);
  const borders = ['top', 'right', 'bottom', 'left'].map(edge).join(';');
  return `<div class="lbl${c.border ? ' bd' : ''}${c.align === 'center' ? ' ctr' : ''}" style="left:${x.toFixed(2)}mm;top:${y.toFixed(2)}mm;width:${g.w}mm;height:${g.h}mm;padding:${pad}mm;${borders}"><div class="txt">${lines}</div>${dia}</div>`;
}

function labelSkip(g) { return g.roll ? 0 : Math.max(0, Math.min(g.cols * g.rows - 1, Math.round(+labelCfg.skip || 1) - 1)); }
function pagesHTML(labels, g, o) {
  const per = g.cols * g.rows, skip = labelSkip(g), total = skip + labels.length;
  const np = Math.max(1, Math.ceil(total / per)), shown = Math.min(np, o.maxPages || np);
  let html = '';
  for (let pg = 0; pg < shown; pg++) {
    let inner = '';
    for (let k = 0; k < per; k++) {
      const s = pg * per + k, c = k % g.cols, r = Math.floor(k / g.cols);
      const x = g.x0 + c * (g.w + g.gx), y = g.y0 + r * (g.h + g.gy);
      const slot = cls => `<div class="lslot${cls}" style="left:${x.toFixed(2)}mm;top:${y.toFixed(2)}mm;width:${g.w}mm;height:${g.h}mm"></div>`;
      if (s < skip) { if (o.preview) inner += slot(' used'); continue; }
      const l = labels[s - skip];
      if (!l) { if (o.preview && !g.roll) inner += slot(''); continue; }
      inner += labelHTML(l, g, x, y);
    }
    const page = `<div class="lpage" style="width:${g.pw}mm;height:${g.ph}mm${o.preview ? `;transform:scale(${o.scale});transform-origin:0 0` : ''}">${inner}</div>`;
    html += o.preview ? `<div class="pwrap" style="width:${(g.pw * MM * o.scale).toFixed(1)}px;height:${(g.ph * MM * o.scale).toFixed(1)}px">${page}</div>` : page;
  }
  return { html, pages: np, shown };
}

function renderLabelPreview() {
  const box = $('#lPrev'); if (!box || $('#labelEditor').hidden) return;
  const g = labelGeom(), labels = buildLabels();
  const avail = Math.max(260, box.clientWidth - 48);
  if (!labels.length) {
    $('#lblCount').textContent = '0 étiquette';
    box.innerHTML = `<div class="empty">Aucune pièce à étiqueter${labelCfg.mat ? ' pour ce matériau' : ''}. Complétez la liste de débit, puis revenez ici.</div>`;
    return;
  }
  let html = '';
  if (!g.roll) {
    const bs = Math.min(3.2, avail / (g.w * MM));
    html += `<p class="eyebrow">Une étiquette en grand</p><div class="pwrap" style="width:${(g.w * MM * bs).toFixed(1)}px;height:${(g.h * MM * bs).toFixed(1)}px"><div class="lpage" style="width:${g.w}mm;height:${g.h}mm;transform:scale(${bs});transform-origin:0 0">${labelHTML(labels[0], g, 0, 0)}</div></div><p class="eyebrow">Planches à imprimer</p>`;
  }
  const scale = g.roll ? Math.min(2, avail / (g.pw * MM)) : Math.min(0.9, avail / (g.pw * MM));
  const r = pagesHTML(labels, g, { preview: true, scale, maxPages: g.roll ? 30 : 4 });
  html += r.html;
  if (r.pages > r.shown) html += `<p class="hint">… et ${r.pages - r.shown} autre${r.pages - r.shown > 1 ? 's' : ''} page${r.pages - r.shown > 1 ? 's' : ''}, toutes imprimées.</p>`;
  const nl = labels.length;
  $('#lblCount').textContent = `${nl} étiquette${nl > 1 ? 's' : ''} · ${r.pages} ${g.roll ? 'étiquette' : 'planche'}${r.pages > 1 ? 's' : ''}`;
  box.innerHTML = html;
}

/* ---------- Formulaire ---------- */
function renderFieldRows() {
  const fs = labelCfg.fields, n = fs.length;
  $('#lFields').innerHTML = fs.map((f, i) => `<div class="frow${f.on ? '' : ' off'}" data-i="${i}">
    <input id="lf-${f.k}" type="checkbox" data-a="on" ${f.on ? 'checked' : ''}>
    <label for="lf-${f.k}">${FIELDS[f.k].t}</label>
    <select id="lf-${f.k}-size" data-a="size" aria-label="Taille : ${FIELDS[f.k].t}">${SIZES.map(([v, t]) => `<option value="${v}" ${v === f.size ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <label class="chk" for="lf-${f.k}-b" title="Gras"><input id="lf-${f.k}-b" type="checkbox" data-a="bold" ${f.bold ? 'checked' : ''}>G</label>
    <button type="button" class="icon" data-a="up" ${i === 0 ? 'disabled' : ''} title="Monter" aria-label="Monter ${FIELDS[f.k].t}">↑</button>
    <button type="button" class="icon" data-a="down" ${i === n - 1 ? 'disabled' : ''} title="Descendre" aria-label="Descendre ${FIELDS[f.k].t}">↓</button>
  </div>`).join('');
}
function fillLabelForm() {
  const c = labelCfg;
  $('#lFormat').innerHTML = Object.entries(PRESETS).map(([k, p]) => `<option value="${k}" ${k === c.format ? 'selected' : ''}>${p.t}</option>`).join('');
  document.querySelectorAll('#lCustom [data-c]').forEach(i => { const v = c.custom[i.dataset.c]; if (i.type === 'checkbox') i.checked = !!v; else i.value = v; });
  $('#lSkip').value = c.skip; $('#lPad').value = c.pad; $('#lOffX').value = c.offX; $('#lOffY').value = c.offY;
  $('#lFree').value = c.free; $('#lDiagram').checked = c.diagram; $('#lBorder').checked = c.border;
  $('#lBars').checked = c.bars; $('#lBarColor').value = /^#[0-9a-f]{6}$/i.test(c.barColor) ? c.barColor : '#2b3a8f'; $('#lBarW').value = c.barW;
  $('#lBarOpts').hidden = !c.bars;
  $('#lAlign').value = c.align; $('#lOrder').value = c.order; $('#lPer').value = c.per;
  const ms = mats();
  if (c.mat && !ms.includes(c.mat)) c.mat = '';
  $('#lMat').innerHTML = `<option value="">Tous les matériaux</option>` + ms.map(m => `<option value="${esc(m)}" ${m === c.mat ? 'selected' : ''}>${esc(m)}</option>`).join('');
  if (c.list && !state.lists.some(l => l.id === c.list)) c.list = '';
  $('#lList').innerHTML = `<option value="">Toutes les listes</option>` + state.lists.map((l, i) => `<option value="${l.id}" ${l.id === c.list ? 'selected' : ''}>${letterOf(i)} · ${esc(l.name || 'Liste sans nom')}</option>`).join('');
  $('#lList').closest('.field').hidden = !multiList();
  syncFormatUI(); renderFieldRows();
}
function syncFormatUI() {
  const g = labelGeom();
  $('#lCustom').hidden = labelCfg.format !== 'custom';
  ['lSkip', 'lOffX', 'lOffY'].forEach(id => { $('#' + id).closest('.field').hidden = g.roll; });
  $('#lOrder').disabled = !lastResult;
}
let lblT;
function labelChanged() { saveLabelCfg(); clearTimeout(lblT); lblT = setTimeout(renderLabelPreview, 60); }

function lblMsg(type, html) { const m = $('#lblMsg'); if (!html) { m.hidden = true; return; } m.className = `msg ${type} lbl-msg`; m.innerHTML = html; m.hidden = false; }

let lblReturnFocus = null;
async function openLabels() {
  if (running) return;
  const hasPieces = state.pieces.some(p => p.L > 0 && p.W > 0 && +p.qty > 0);
  if (hasPieces && (!lastResult || !$('#stale').hidden)) await runOptimize(false, false);
  lblReturnFocus = document.activeElement;
  lblMsg();
  if (!lastResult) lblMsg('warn', "Aucun plan de coupe : les étiquettes suivent l'ordre de la liste, sans numéro de panneau.");
  $('#labelEditor').hidden = false;
  document.body.style.overflow = 'hidden';
  fillLabelForm(); renderLabelPreview();
  $('#lFormat').focus();
}
function closeLabels() {
  $('#labelEditor').hidden = true; document.body.style.overflow = '';
  if (lblReturnFocus && lblReturnFocus.focus) lblReturnFocus.focus();
}

async function outputLabels(pdf) {
  const g = labelGeom(), labels = buildLabels();
  if (!labels.length) return;
  $('#labelPrint').innerHTML = pagesHTML(labels, g, { preview: false }).html;
  const st = document.createElement('style');
  st.textContent = `@page{size:${g.pw}mm ${g.ph}mm;margin:0}`;
  document.head.appendChild(st);
  document.body.classList.add('printing-labels');
  try {
    const o = { kind: 'labels', w: g.pw, h: g.ph };
    if (DESKTOP) { if (pdf) await window.opticoupe.exportPDF(`${slug()} - étiquettes.pdf`, o); else await window.opticoupe.print(o); }
    else window.print();
  } catch (e) {
    lblMsg('err', `Impression impossible : ${esc(e.message)}`);
  } finally {
    document.body.classList.remove('printing-labels'); st.remove(); $('#labelPrint').innerHTML = '';
  }
}

function initLabels() {
  if (!DESKTOP) document.querySelectorAll('.desktop-only').forEach(el => { el.hidden = true; });
  $('#lblClose').onclick = closeLabels;
  $('#lblPrint').onclick = () => outputLabels(false);
  $('#lblPdf').onclick = () => outputLabels(true);
  $('#labelEditor').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeLabels(); } });
  $('#lFormat').addEventListener('change', e => {
    labelCfg.format = e.target.value;
    if (labelCfg.format === 'custom') { const cur = labelGeom(); Object.assign(labelCfg.custom, { w: cur.w, h: cur.h }); }
    fillLabelForm(); labelChanged();
  });
  $('#lCustom').addEventListener('input', e => {
    const i = e.target, k = i.dataset.c; if (!k) return;
    labelCfg.custom[k] = i.type === 'checkbox' ? i.checked : +i.value;
    syncFormatUI(); labelChanged();
  });
  const bindNum = (id, k) => $('#' + id).addEventListener('input', e => { labelCfg[k] = +e.target.value || 0; labelChanged(); });
  bindNum('lSkip', 'skip'); bindNum('lPad', 'pad'); bindNum('lOffX', 'offX'); bindNum('lOffY', 'offY');
  $('#lFree').addEventListener('input', e => { labelCfg.free = e.target.value; labelChanged(); });
  $('#lDiagram').addEventListener('change', e => { labelCfg.diagram = e.target.checked; labelChanged(); });
  $('#lBorder').addEventListener('change', e => { labelCfg.border = e.target.checked; labelChanged(); });
  $('#lBars').addEventListener('change', e => { labelCfg.bars = e.target.checked; $('#lBarOpts').hidden = !labelCfg.bars; labelChanged(); });
  $('#lBarColor').addEventListener('input', e => { labelCfg.barColor = e.target.value; labelChanged(); });
  $('#lBarW').addEventListener('input', e => { labelCfg.barW = +e.target.value || 2.5; labelChanged(); });
  [['lAlign', 'align'], ['lOrder', 'order'], ['lPer', 'per'], ['lMat', 'mat'], ['lList', 'list']].forEach(([id, k]) =>
    $('#' + id).addEventListener('change', e => { labelCfg[k] = e.target.value; labelChanged(); }));
  $('#lFields').addEventListener('change', e => {
    const row = e.target.closest('.frow'); if (!row) return;
    const f = labelCfg.fields[+row.dataset.i], a = e.target.dataset.a;
    if (a === 'on') { f.on = e.target.checked; row.classList.toggle('off', !f.on); }
    else if (a === 'bold') f.bold = e.target.checked;
    else if (a === 'size') f.size = e.target.value;
    labelChanged();
  });
  $('#lFields').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = +b.closest('.frow').dataset.i, j = b.dataset.a === 'up' ? i - 1 : i + 1, fs = labelCfg.fields;
    if (j < 0 || j >= fs.length) return;
    [fs[i], fs[j]] = [fs[j], fs[i]];
    renderFieldRows(); labelChanged();
    const nb = $(`#lFields .frow[data-i="${j}"] button[data-a="${b.dataset.a}"]`); if (nb && !nb.disabled) nb.focus();
  });
  let armed = null; const rb = $('#lReset');
  rb.onclick = () => {
    if (!armed) { rb.textContent = 'Confirmer : tout rétablir'; rb.classList.add('danger-confirm'); armed = setTimeout(() => { armed = null; rb.textContent = "Rétablir les réglages d'origine"; rb.classList.remove('danger-confirm'); }, 4000); return; }
    clearTimeout(armed); armed = null; rb.textContent = "Rétablir les réglages d'origine"; rb.classList.remove('danger-confirm');
    labelCfg = clone(LBL_DEFAULT); fillLabelForm(); labelChanged();
  };
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(renderLabelPreview, 120); });
}
