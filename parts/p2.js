'use strict';
/* ========= Etat, stockage, saisie, import / export ========= */
const DESKTOP = !!(window.opticoupe && window.opticoupe.desktop);
const LOCAL = DESKTOP || location.protocol === 'file:';
const $ = (s, r = document) => r.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9);
const KEY = 'opticoupe.v1';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('fr-BE', { minimumFractionDigits: d, maximumFractionDigits: d });
const clamp2 = v => Math.max(0, Math.min(2, Math.round(+v || 0)));
const DEF_PARAMS = { kerf: 4, trim: 10, minChute: 200, level: 'normal' };
// Suite de fil (générateur de caissons, 2.2.0) : « S1 · 1/2 · en bas » → { nom: 'S1', rang: 1, n: 2, ou: 'en bas', court: 'S1 1/2' }
function suiteDe(txt) {
  const m = /^\s*([^·\s]+)\s*·?\s*(\d+)\s*\/\s*(\d+)\s*(?:·\s*(.*))?$/.exec(String(txt || ''));
  if (!m || !(+m[2] >= 1) || +m[2] > +m[3]) return null;
  return { nom: m[1], rang: +m[2], n: +m[3], ou: (m[4] || '').trim(), court: `${m[1]} ${m[2]}/${m[3]}` };
}

function exampleState() {
  const M1 = 'Mélaminé blanc 19 mm', M2 = 'Chêne plaqué 19 mm';
  const LA = uid(), LB = uid();
  const P = (name, L, W, qty, mat, fil, chL, chW) => ({ id: uid(), name, L, W, qty, mat, fil, chL, chW, list: mat === M1 ? LA : LB });
  return {
    example: true, project: 'Exemple – cuisine 3 caissons + colonne',
    lists: [{ id: LA, name: 'Caissons' }, { id: LB, name: 'Façades' }],
    params: { ...DEF_PARAMS },
    panels: [
      { id: uid(), mat: M1, L: 2800, W: 2070, qty: '', veine: false },
      { id: uid(), mat: M2, L: 2500, W: 1220, qty: '', veine: true },
    ],
    pieces: [
      P('Côté caisson bas', 720, 560, 6, M1, true, 1, 0),
      P('Fond caisson bas', 764, 560, 3, M1, true, 1, 0),
      P('Tablette', 762, 520, 3, M1, true, 1, 0),
      P('Traverse', 764, 100, 6, M1, true, 0, 0),
      P('Côté colonne', 2100, 560, 2, M1, true, 1, 0),
      P('Dessus / fond colonne', 562, 560, 2, M1, true, 1, 0),
      P('Tablette colonne', 560, 520, 4, M1, true, 1, 0),
      P('Plinthe', 2380, 120, 1, M1, true, 1, 0),
      P('Porte caisson', 716, 397, 6, M2, true, 2, 2),
      P('Porte colonne', 2096, 597, 1, M2, true, 2, 2),
      P('Façade tiroir', 397, 176, 3, M2, true, 2, 2),
      P('Fileur', 716, 50, 2, M2, true, 1, 0),
    ],
  };
}

function normalizeState(o) {
  const s = {
    example: !!o.example, project: String(o.project || ''), autoName: !!o.autoName,
    lists: (Array.isArray(o.lists) ? o.lists : []).filter(l => l && l.id).map(l => ({ id: String(l.id), name: String(l.name || '') })),
    params: Object.assign({ ...DEF_PARAMS }, o.params || {}),
    panels: (o.panels || []).map(p => ({ id: p.id || uid(), mat: String(p.mat || ''), L: +p.L || 0, W: +p.W || 0,
      qty: (p.qty === '' || p.qty == null) ? '' : Math.max(0, Math.floor(+p.qty || 0)), veine: !!p.veine })),
    pieces: (o.pieces || []).map(p => ({ id: p.id || uid(), name: String(p.name || ''), L: +p.L || 0, W: +p.W || 0,
      qty: p.qty === '' ? '' : Math.max(0, Math.floor(+p.qty || 0)), mat: String(p.mat || ''), fil: p.fil !== false,
      chL: clamp2(p.chL), chW: clamp2(p.chW), list: String(p.list || ''),
      // repère de la pièce et programmes CN : envoyés par le générateur de caissons (vides sinon)
      rep: String(p.rep || ''), cn: String(p.cn || ''),
      // suite de fil (« S1 · 1/2 · en bas ») : façades d'une colonne débitées dans la même bande, dans l'ordre
      suite: String(p.suite || '') })),
  };
  // Anciens projets (sans listes) : toutes les pièces vont dans une première liste.
  if (!s.lists.length) s.lists.push({ id: uid(), name: '' });
  const ids = new Set(s.lists.map(l => l.id));
  s.pieces.forEach(p => { if (!ids.has(p.list)) p.list = s.lists[0].id; });
  sortPieces(s);
  return s;
}

/* ---------- Listes (un meuble / un fichier importé = une liste, repérée A, B, C…) ---------- */
function letterOf(i) { let s = '', n = i + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
function listInfo(id) {
  const i = state.lists.findIndex(l => l.id === id);
  const l = state.lists[i] || { name: '' };
  return { i, letter: i >= 0 ? letterOf(i) : '?', name: l.name || 'Liste sans nom' };
}
const multiList = () => state.lists.length > 1;
// Les pièces restent groupées par liste, dans l'ordre des listes : les repères se suivent dans chaque liste.
function sortPieces(s = state) {
  const ord = new Map(s.lists.map((l, i) => [l.id, i]));
  s.pieces = s.pieces.map((p, i) => [p, i]).sort((a, b) => ((ord.get(a[0].list) ?? 1e9) - (ord.get(b[0].list) ?? 1e9)) || a[1] - b[1]).map(x => x[0]);
}
function listByName(name, create) {
  const n = norm(name);
  let l = state.lists.find(x => norm(x.name) === n);
  if (!l && create) { l = { id: uid(), name: String(name || '').trim() }; state.lists.push(l); }
  return l || null;
}
function load() {
  try {
    const s = localStorage.getItem(KEY);
    if (s) { const o = JSON.parse(s); if (o && Array.isArray(o.pieces) && Array.isArray(o.panels)) return normalizeState(o); }
  } catch (e) { /* stockage indisponible */ }
  return null;
}
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }, 250); }
let state = load() || exampleState();
let lastResult = null;

function changed() { save(); if (lastResult) $('#stale').hidden = false; }
const mats = () => [...new Set(state.panels.map(p => p.mat.trim()).filter(Boolean))];
const sumQty = arr => arr.reduce((s, p) => s + (+p.qty || 0), 0);

function showMsg(type, html) {
  const el = $('#importMsg');
  el.className = 'msg ' + type; el.innerHTML = html; el.hidden = false;
  void el.offsetWidth; el.classList.add('flash');
  try { el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch (e) {}
}

/* ---------- Tableau des panneaux ---------- */
function renderPanels() {
  const tb = $('#tblPanels tbody');
  tb.innerHTML = state.panels.map(p => `<tr data-id="${p.id}">
    <td><input id="pn-${p.id}-mat" type="text" data-k="mat" value="${esc(p.mat)}" placeholder="ex. MDF 18 mm" aria-label="Matériau"></td>
    <td><input id="pn-${p.id}-L" type="number" data-k="L" min="1" value="${p.L || ''}" aria-label="Longueur en mm"></td>
    <td><input id="pn-${p.id}-W" type="number" data-k="W" min="1" value="${p.W || ''}" aria-label="Largeur en mm"></td>
    <td><input id="pn-${p.id}-qty" type="number" data-k="qty" min="0" value="${p.qty === '' ? '' : p.qty}" placeholder="∞" aria-label="Stock disponible"></td>
    <td class="c"><input id="pn-${p.id}-veine" type="checkbox" data-k="veine" ${p.veine ? 'checked' : ''} aria-label="Panneau veiné"></td>
    <td class="c"><button type="button" class="icon" data-act="del" title="Supprimer ce panneau" aria-label="Supprimer ce panneau">✕</button></td>
  </tr>`).join('') || `<tr><td colspan="6" class="empty">Aucun panneau. Ajoutez au moins un panneau brut.</td></tr>`;
}

/* ---------- Tableau de la liste de débit ---------- */
function pieceOk(p) { return mats().includes(p.mat) && p.L > 0 && p.W > 0; }
function renderPieces() {
  const ms = mats();
  const tb = $('#tblPieces tbody');
  const opt3 = v => [0, 1, 2].map(n => `<option value="${n}" ${n === v ? 'selected' : ''}>${n}</option>`).join('');
  const pieceRowHTML = (p, i) => {
    const known = ms.includes(p.mat);
    const list = known ? ms : [p.mat, ...ms];
    const opts = list.map(m => `<option value="${esc(m)}" ${m === p.mat ? 'selected' : ''}>${esc(m || '— choisir —')}${!known && m === p.mat && m ? ' (absent)' : ''}</option>`).join('');
    return `<tr data-id="${p.id}" class="${pieceOk(p) ? '' : 'bad'}">
      <td class="idx"${p.rep ? ` title="Repère de la pièce (ligne ${i + 1})"` : ''}>${p.rep ? `<b class="rep">${esc(p.rep)}</b>` : i + 1}${(s => s ? `<span class="suite" title="Fil suivi : débitée dans la même bande que les autres pièces de la suite ${esc(s.nom)}, l'une après l'autre${s.ou ? ` (celle-ci ${esc(s.ou)})` : ''}">${esc(s.court)}</span>` : '')(suiteDe(p.suite))}</td>
      <td><input id="pc-${p.id}-name" type="text" data-k="name" value="${esc(p.name)}" placeholder="Pièce ${i + 1}" aria-label="Désignation"></td>
      <td><input id="pc-${p.id}-L" type="number" data-k="L" min="1" value="${p.L || ''}" aria-label="Longueur en mm"></td>
      <td><input id="pc-${p.id}-W" type="number" data-k="W" min="1" value="${p.W || ''}" aria-label="Largeur en mm"></td>
      <td><input id="pc-${p.id}-qty" type="number" data-k="qty" min="0" value="${p.qty === '' ? '' : p.qty}" aria-label="Quantité" style="min-width:52px"></td>
      <td><select id="pc-${p.id}-mat" data-k="mat" aria-label="Matériau">${opts}</select></td>
      <td class="c"><input id="pc-${p.id}-fil" type="checkbox" data-k="fil" ${p.fil ? 'checked' : ''} aria-label="Respecter le sens du fil"></td>
      <td class="c"><select id="pc-${p.id}-chL" data-k="chL" aria-label="Chants sur les longueurs">${opt3(p.chL)}</select></td>
      <td class="c"><select id="pc-${p.id}-chW" data-k="chW" aria-label="Chants sur les largeurs">${opt3(p.chW)}</select></td>
      <td class="c" style="white-space:nowrap"><button type="button" class="icon dup" data-act="dup" title="Dupliquer la ligne" aria-label="Dupliquer la ligne">⧉</button><button type="button" class="icon" data-act="del" title="Supprimer la ligne" aria-label="Supprimer la ligne">✕</button></td>
    </tr>`;
  };
  // Un bandeau par liste, suivi de ses pièces
  let html = '';
  state.lists.forEach((l, li) => {
    const rows = state.pieces.map((p, i) => ({ p, i })).filter(x => x.p.list === l.id);
    const q = sumQty(rows.map(x => x.p));
    html += `<tr class="lhead" data-list="${l.id}"><td colspan="10"><div class="lh">
      <span class="lbadge" aria-hidden="true">${letterOf(li)}</span>
      <input id="ln-${l.id}" type="text" class="lname" data-k="lname" value="${esc(l.name)}" placeholder="Nom de la liste (ex. Meuble hall)" aria-label="Nom de la liste ${letterOf(li)}">
      <span class="lh-count">${rows.length} ligne${rows.length > 1 ? 's' : ''} · ${q} pièce${q > 1 ? 's' : ''}</span>
      <span class="lh-actions"><button type="button" data-act="addpiece">+ Pièce</button><button type="button" class="icon" data-act="dellist" title="Supprimer cette liste et ses pièces" aria-label="Supprimer la liste ${letterOf(li)}">✕</button></span>
    </div></td></tr>`;
    html += rows.length ? rows.map(x => pieceRowHTML(x.p, x.i)).join('')
      : `<tr class="lempty" data-list="${l.id}"><td colspan="10" class="empty">Liste vide. Cliquez sur « + Pièce », collez des lignes copiées depuis Excel ou importez un fichier.</td></tr>`;
  });
  tb.innerHTML = html;
  updateCount();
}
function updateCount() {
  const n = state.pieces.length, q = sumQty(state.pieces), nl = state.lists.length;
  $('#piecesCount').textContent = `${nl > 1 ? nl + ' listes · ' : ''}${n} ligne${n > 1 ? 's' : ''} · ${q} pièce${q > 1 ? 's' : ''}`;
  $('#exampleTag').hidden = !state.example;
  // comptage de chaque bandeau, sans tout redessiner (garde le curseur dans la case)
  document.querySelectorAll('#tblPieces tr.lhead').forEach(tr => {
    const ps = state.pieces.filter(p => p.list === tr.dataset.list), qq = sumQty(ps), c = tr.querySelector('.lh-count');
    if (c) c.textContent = `${ps.length} ligne${ps.length > 1 ? 's' : ''} · ${qq} pièce${qq > 1 ? 's' : ''}`;
  });
}
function lastListId() { return (state.lists[state.lists.length - 1] || {}).id; }
function addPieceTo(listId, afterId) {
  const ref = afterId ? state.pieces.find(p => p.id === afterId) : [...state.pieces].reverse().find(p => p.list === listId);
  const np = newPiece(ref); np.list = listId;
  const at = afterId ? state.pieces.findIndex(p => p.id === afterId) + 1 : state.pieces.length;
  state.pieces.splice(at, 0, np); sortPieces();
  renderPieces(); changed();
  return np;
}
function renderAll() {
  $('#proj').value = state.project || '';
  $('#pKerf').value = state.params.kerf; $('#pTrim').value = state.params.trim;
  $('#pChute').value = state.params.minChute; $('#pLevel').value = state.params.level;
  renderPanels(); renderPieces();
}

function setVal(arr, it, t) {
  const k = t.dataset.k;
  if (t.type === 'checkbox') it[k] = t.checked;
  else if (k === 'chL' || k === 'chW') it[k] = +t.value;
  else if (k === 'qty') it[k] = t.value === '' ? '' : Math.max(0, Math.floor(+t.value));
  else if (k === 'L' || k === 'W') it[k] = t.value === '' ? 0 : Math.max(0, +t.value);
  else it[k] = t.value;
}
function newPiece(from) {
  return { id: uid(), name: '', L: 0, W: 0, qty: 1, mat: (from && from.mat) || mats()[0] || '', fil: true, chL: 0, chW: 0, list: (from && from.list) || lastListId() };
}

function bindInputs() {
  const tp = $('#tblPanels'), tc = $('#tblPieces');
  tp.addEventListener('focusin', e => { if (e.target.dataset.k === 'mat') e.target.dataset.old = e.target.value.trim(); });
  tp.addEventListener('input', e => {
    const t = e.target, tr = t.closest('tr[data-id]'); if (!tr || !t.dataset.k) return;
    const it = state.panels.find(x => x.id === tr.dataset.id); if (!it) return;
    setVal('panels', it, t); if (t.dataset.k === 'mat') it.mat = t.value; changed();
  });
  tp.addEventListener('change', e => {
    const t = e.target; if (t.dataset.k !== 'mat') return;
    const tr = t.closest('tr[data-id]'); const it = state.panels.find(x => x.id === tr.dataset.id);
    const old = t.dataset.old || '', nv = t.value.trim(); it.mat = nv;
    if (old && old !== nv && !state.panels.some(p => p.mat.trim() === old)) state.pieces.forEach(p => { if (p.mat === old) p.mat = nv; });
    t.dataset.old = nv; renderPieces(); changed();
  });
  tp.addEventListener('click', e => {
    const b = e.target.closest('button[data-act="del"]'); if (!b) return;
    state.panels = state.panels.filter(p => p.id !== b.closest('tr').dataset.id);
    renderPanels(); renderPieces(); changed();
  });

  tc.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.k === 'lname') {
      const l = state.lists.find(x => x.id === t.closest('tr').dataset.list);
      if (l) { l.name = t.value; changed(); }
      return;
    }
    const tr = t.closest('tr[data-id]'); if (!tr || !t.dataset.k) return;
    const it = state.pieces.find(x => x.id === tr.dataset.id); if (!it) return;
    setVal('pieces', it, t); tr.classList.toggle('bad', !pieceOk(it)); updateCount(); changed();
  });
  let delArm = null;
  tc.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const tr = b.closest('tr');
    if (tr.dataset.list) {
      const lid = tr.dataset.list;
      if (b.dataset.act === 'addpiece') {
        const np = addPieceTo(lid);
        const i = document.getElementById(`pc-${np.id}-name`); if (i) i.focus();
      } else if (b.dataset.act === 'dellist') {
        // suppression en deux temps : le premier clic demande confirmation
        if (delArm !== b) {
          if (delArm) { delArm.textContent = '✕'; delArm.classList.remove('danger-confirm'); }
          delArm = b; b.textContent = 'Supprimer la liste ?'; b.classList.add('danger-confirm');
          setTimeout(() => { if (delArm === b) { delArm = null; b.textContent = '✕'; b.classList.remove('danger-confirm'); } }, 4000);
          return;
        }
        delArm = null;
        state.pieces = state.pieces.filter(p => p.list !== lid);
        state.lists = state.lists.filter(l => l.id !== lid);
        if (!state.lists.length) state.lists.push({ id: uid(), name: '' });
        renderPieces(); changed();
      }
      return;
    }
    const id = tr.dataset.id, i = state.pieces.findIndex(p => p.id === id); if (i < 0) return;
    if (b.dataset.act === 'del') state.pieces.splice(i, 1);
    else state.pieces.splice(i + 1, 0, { ...state.pieces[i], id: uid(), suite: '' }); // une copie n'est pas dans la suite
    renderPieces(); changed();
  });
  tc.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.target.tagName === 'BUTTON') return;
    const td = e.target.closest('td'); const tr = td && td.parentElement; if (!tr || !tr.dataset.id) return;
    e.preventDefault();
    const col = [...tr.children].indexOf(td);
    let next = tr.nextElementSibling;
    if (!next || !next.dataset.id) {
      // fin de la liste : nouvelle ligne dans la même liste
      const cur = state.pieces.find(p => p.id === tr.dataset.id);
      const np = addPieceTo(cur.list, cur.id);
      next = document.querySelector(`#tblPieces tr[data-id="${np.id}"]`);
    }
    const el = next && next.children[col] && next.children[col].querySelector('input,select');
    if (el) { el.focus(); if (el.select) el.select(); }
  });
  tc.addEventListener('paste', e => {
    if (e.target.dataset && e.target.dataset.k === 'lname') return;
    const txt = (e.clipboardData && e.clipboardData.getData('text')) || '';
    if (!/\t|\n/.test(txt.trim())) return;
    e.preventDefault();
    const rows = txt.replace(/\r/g, '').split('\n').filter(l => l.trim()).map(l => l.split('\t'));
    // les lignes collées vont dans la liste où se trouve le curseur
    const tr = e.target.closest && e.target.closest('tr');
    const pc = tr && tr.dataset.id ? state.pieces.find(p => p.id === tr.dataset.id) : null;
    const lid = pc ? pc.list : (tr && tr.dataset.list) || lastListId();
    commitImport(parseRows(rows), { label: 'le presse-papiers', where: '', mode: 'paste', listId: lid, defaultMat: pc ? pc.mat : '' });
  });

  $('#btnAddPanel').onclick = () => {
    state.panels.push({ id: uid(), mat: '', L: 2800, W: 2070, qty: '', veine: false });
    renderPanels(); changed(); const tb = $('#tblPanels tbody'); const i = tb.lastElementChild.querySelector('input'); i && i.focus();
  };
  $('#btnAddPiece').onclick = () => {
    const np = addPieceTo(lastListId());
    const i = document.getElementById(`pc-${np.id}-name`); if (i) i.focus();
  };
  $('#btnAddList').onclick = () => {
    const l = { id: uid(), name: '' }; state.lists.push(l);
    renderPieces(); changed();
    const i = document.getElementById(`ln-${l.id}`); if (i) i.focus();
  };
  $('#proj').addEventListener('input', e => { state.project = e.target.value; state.autoName = false; save(); });
  [['pKerf', 'kerf'], ['pTrim', 'trim'], ['pChute', 'minChute']].forEach(([id, k]) =>
    $('#' + id).addEventListener('input', e => { state.params[k] = Math.max(0, +e.target.value || 0); changed(); }));
  $('#pLevel').addEventListener('change', e => { state.params.level = e.target.value; save(); });
}

/* ---------- Lecture des fichiers ---------- */
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
function num(v) {
  if (typeof v === 'number') return v;
  const m = String(v ?? '').replace(/\s/g, '').replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? +m[0] : NaN;
}
const isNum = v => typeof v === 'number' || /^\s*\d+([.,]\d+)?\s*(mm)?\s*$/i.test(String(v ?? ''));
const truthy = v => v === true || v === 1 || /^(1|oui|o|yes|y|x|vrai|true|v|ok)$/i.test(String(v ?? '').trim());
const chVal = v => isNum(v) ? clamp2(num(v)) : (truthy(v) ? 1 : 0);
/* Reconnaît le rôle d'une colonne d'après son en-tête (listes maison, Aleker/Obvie, exports divers). */
function colKind(raw) {
  const r = String(raw ?? '').trim().replace(/\s*\((mm|cm)\)\s*$/i, ''), n = norm(r).replace(/(mm|cm)$/, '');
  if (!n) return null;
  // Générateur de caissons (SketchUp) : repère de la pièce (« 3-07 ») et programmes CN, imprimés sur les étiquettes
  if (n === 'reperecaisson') return 'rep';
  if (n === 'programmescn') return 'cn';
  // … et la suite de fil d'une façade (2.2.0) : « S1 · 1/2 · en bas »
  if (n === 'suitedefil') return 'suite';
  if (n.includes('chant')) {
    // Envoi Aleker : un chant par face (avant / arrière = longueurs, gauche / droit = largeurs)
    if (/(avant|arriere)/.test(n)) return n.includes('avant') ? 'eL1' : 'eL2';
    if (/(gauche|droit)/.test(n)) return n.includes('gauche') ? 'eW1' : 'eW2';
    if (n.includes('larg')) return 'chW';
    if (n.includes('long')) return 'chL';
    if (r.slice(-1) === 'l') return 'chW';
    if (r.slice(-1) === 'L') return 'chL';
    return 'ch';
  }
  if (r === 'L') return 'L';
  if (r === 'l') return 'W';
  if (/(famille|generique|fournisseur|prix|cout|poids|surface|commentaire|client|contremarque|calque)/.test(n)) return null;
  if (/^(lg|length|len|h|dim1|dim1debit)$/.test(n) || /^(long|haut)/.test(n)) return 'L';
  if (/^(width|w|p|dim2|dim2debit)$/.test(n) || /^(larg|prof)/.test(n)) return 'W';
  if (/^(ep|eps|epais|thickness|dim3|dim3debit)$/.test(n) || n.startsWith('epaisseur')) return 'ep';
  if (/^(qt|qty|nb|nbre|nbr|q|pcs|nbpieces)$/.test(n) || /^(qte|quant|nombre)/.test(n)) return 'qty';
  if (/(materiau|matiere|panneau|material|decor|essence|support)/.test(n) || n === 'mat') return 'mat';
  if (/^(rotation|pivot|tourner)/.test(n)) return 'rot';
  if (/(^fil|sensdufil|veinage|grain)/.test(n)) return 'fil';
  if (/^(liste|list|listededebit|lot|ouvrage)$/.test(n)) return 'list';
  if (/^(groupe|group|meuble|module)$/.test(n)) return 'grp';
  if (/(designation|nom|repere|ref|description|libelle|piece|name|article|element)/.test(n)) return 'name';
  return null;
}
// Si plusieurs colonnes ont le même rôle : cotes de débit avant cotes finies, Désignation avant Réf, Qté avant Qté totale.
function colPrio(raw, kind) {
  const n = norm(raw);
  return (n.includes('debit') ? 2 : 0) - (n.includes('fini') ? 1 : 0) - (/(total|nette)/.test(n) ? 1 : 0)
    + (kind === 'name' && n.includes('designation') ? 1 : 0) - (kind === 'name' && n.startsWith('ref') ? 1 : 0);
}
function headerMap(row) {
  const best = {};
  row.forEach((c, j) => { const k = colKind(c); if (!k) return; const p = colPrio(c, k); if (!best[k] || p > best[k].p) best[k] = { j, p }; });
  const map = {}; for (const k in best) map[k] = best[k].j;
  return map;
}
function parseChants(v) {
  const s = String(v).trim();
  if (isNum(s)) { const n = Math.max(0, Math.min(4, Math.round(num(s)))); return [Math.min(2, n), Math.max(0, n - 2)]; }
  const cL = (s.match(/(^|[^A-Za-z])L[12]?(?![A-Za-z])/g) || []).length, cW = (s.match(/(^|[^A-Za-z])l[12]?(?![A-Za-z])/g) || []).length;
  if (cL || cW) return [clamp2(cL), clamp2(cW)];
  return truthy(s) ? [2, 2] : [0, 0];
}
// Matériau + épaisseur : un 8 mm et un 19 mm du même décor sont deux panneaux différents.
function matKey(txt, ep) {
  let m = String(txt ?? '').trim().replace(/\s+/g, ' ');
  if (ep > 0) {
    const e = String(ep).replace('.', ',');
    const re = new RegExp('(^|[^\\d,.])' + e.replace(',', '[,.]') + '\\s*mm', 'i');
    if (!re.test(m)) m = (m || 'Panneau') + ' ' + e + ' mm';
  }
  return m;
}
/* Lit un tableau (lignes x colonnes) sans rien modifier : renvoie les pièces trouvées. */
function parseRows(rows) {
  rows = rows.filter(r => Array.isArray(r) && r.some(v => String(v ?? '').trim() !== ''));
  let hi = -1, map = null;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const m = headerMap(rows[i]);
    if (m.L !== undefined && m.W !== undefined) { hi = i; map = m; break; }
  }
  if (!map) {
    const order = isNum((rows[0] || [])[0]) ? ['L', 'W', 'qty', 'name', 'mat', 'fil', 'chL', 'chW'] : ['name', 'L', 'W', 'qty', 'mat', 'fil', 'chL', 'chW'];
    map = {}; order.forEach((k, j) => { map[k] = j; });
  }
  const items = []; let skipped = 0;
  const filled = v => v !== undefined && v !== null && String(v).trim() !== '';
  for (const r of rows.slice(hi + 1)) {
    const g = k => map[k] === undefined ? undefined : r[map[k]];
    const L = num(g('L')), W = num(g('W'));
    const qty = filled(g('qty')) ? Math.floor(num(g('qty'))) : 1;
    if (!(L > 0 && W > 0 && qty > 0)) { skipped++; continue; }
    const filExplicit = filled(g('rot')) || filled(g('fil'));
    const fil = filled(g('rot')) ? !truthy(g('rot')) : (filled(g('fil')) ? truthy(g('fil')) : true);
    let chL = chVal(g('chL')), chW = chVal(g('chW'));
    if (filled(g('ch'))) [chL, chW] = parseChants(g('ch'));
    if (['eL1', 'eL2', 'eW1', 'eW2'].some(k => map[k] !== undefined)) {
      // une face « plaquée » = case non vide (code du chant), sauf 0 / non
      const nz = v => filled(v) && !/^(0+([.,]0+)?|non|n|false|faux)$/i.test(String(v).trim()) ? 1 : 0;
      chL = nz(g('eL1')) + nz(g('eL2')); chW = nz(g('eW1')) + nz(g('eW2'));
    }
    let name = String(g('name') ?? '').trim();
    const grp = String(g('grp') ?? '').trim();
    if (grp) name = name ? `${name} (${grp})` : grp;
    const rep = String(g('rep') ?? '').trim(), cn = String(g('cn') ?? '').trim(), suite = String(g('suite') ?? '').trim();
    if (!name && rep) name = rep;
    items.push({ name, L, W, qty, matText: matKey(g('mat'), num(g('ep'))), fil, filExplicit, chL, chW, list: String(g('list') ?? '').trim(), rep, cn, suite });
  }
  return { items, skipped, header: hi >= 0 };
}
/* Classeur à plusieurs feuilles : garde la feuille qui contient la vraie liste de débit. */
function bestSheet(wb) {
  let best = null;
  wb.SheetNames.forEach((sn, i) => {
    const ws = wb.Sheets[sn];
    if (!ws || !ws['!ref']) return;
    const p = parseRows(XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }));
    if (!p.items.length) return;
    const hidden = wb.Workbook && wb.Workbook.Sheets && wb.Workbook.Sheets[i] && wb.Workbook.Sheets[i].Hidden;
    const score = (p.header ? 1e6 : 0) - (hidden ? 5e5 : 0) + p.items.length;
    if (!best || score > best.score) best = { sn, p, score };
  });
  return best;
}
/* Ajoute les pièces lues à la liste et crée les matériaux manquants. */
// o = { label, where, mode: 'file' | 'paste', listName (fichier), listId (collage), replaceAll }
function commitImport(p, o) {
  const label = o.label, where = o.where || '';
  if (!p.items.length) {
    showMsg('err', `<b>Aucune pièce reconnue</b> dans ${esc(label)}${esc(where)}. Il faut une ligne d'en-tête avec au moins une colonne <b>Longueur</b> et une colonne <b>Largeur</b> (en mm). Le bouton « Modèle Excel » fournit un exemple.`);
    return false;
  }
  const created = [];
  const resolve = txt => {
    if (!txt) return (o.defaultMat && mats().includes(o.defaultMat) ? o.defaultMat : mats()[0]) || resolve('Panneau 19 mm');
    const ex = state.panels.find(pn => norm(pn.mat) === norm(txt));
    if (ex) return ex.mat;
    const pn = { id: uid(), mat: txt, L: 2800, W: 2070, qty: '', veine: false };
    state.panels.push(pn); created.push(pn); return txt;
  };
  const pieces = p.items.map(it => ({ id: uid(), name: it.name, L: it.L, W: it.W, qty: it.qty, mat: resolve(it.matText), fil: it.fil, chL: it.chL, chW: it.chW, fx: it.filExplicit, ln: it.list || '', rep: it.rep || '', cn: it.cn || '', suite: it.suite || '' }));
  // veiné : une pièce dont le fil est donné, ou une façade en fil suivi (le bois compte pour cette matière)
  created.forEach(pn => { pn.veine = pieces.some(x => x.mat === pn.mat && ((x.fx && x.fil) || suiteDe(x.suite))); });
  // Tout remplacer : chantier vidé avant l'import (toujours le cas pour les données d'exemple)
  if (o.replaceAll || state.example) {
    if (state.example) { state.project = ''; state.panels = state.panels.filter(pn => pieces.some(x => x.mat === pn.mat.trim())); }
    state.pieces = []; state.lists = [];
  }
  // Import d'un fichier : les listes sans nom qui ne contiennent que des lignes vides disparaissent
  if (o.mode === 'file') {
    const blank = x => !(x.L > 0 && x.W > 0);
    state.lists.filter(l => !l.name.trim() && state.pieces.filter(x => x.list === l.id).every(blank)).forEach(l => {
      state.pieces = state.pieces.filter(x => x.list !== l.id); state.lists = state.lists.filter(y => y !== l);
    });
  }
  // Répartition dans les listes : colonne « Liste » du fichier, sinon le nom du fichier, ou la liste du curseur (collage)
  const groups = new Map();
  pieces.forEach(x => {
    const l = (o.listId && !x.ln && state.lists.find(y => y.id === o.listId)) || listByName(x.ln || o.listName || '', true);
    x.list = l.id; delete x.fx; delete x.ln;
    if (!groups.has(l.id)) groups.set(l.id, []);
    groups.get(l.id).push(x);
  });
  const replaced = [];
  let keptCh = 0;
  for (const [lid, np] of groups) {
    const old = state.pieces.filter(x => x.list === lid);
    if (o.mode === 'file' && old.length) {
      // Réimport : la liste du même nom est remplacée ; les chants saisis à la main sont repris
      // pour les pièces inchangées (même nom, mêmes dimensions) quand le fichier n'en donne pas.
      np.forEach(x => {
        if (x.chL || x.chW) return;
        const m = old.find(y => norm(y.name) === norm(x.name) && y.L === x.L && y.W === x.W && (y.chL || y.chW));
        if (m) { x.chL = m.chL; x.chW = m.chW; keptCh++; }
      });
      state.pieces = state.pieces.filter(x => x.list !== lid);
      replaced.push(lid);
    }
    state.pieces.push(...np);
  }
  if (!state.lists.length) state.lists.push({ id: uid(), name: '' });
  sortPieces();
  state.example = false;
  const lnames = [...groups.keys()].map(lid => { const li = listInfo(lid); return `<b>${li.letter}</b> · ${esc(li.name)}${replaced.includes(lid) ? ' (remplacée)' : ''}`; }).join(', ');
  let html = `<b>${pieces.length} ligne${pieces.length > 1 ? 's' : ''} importée${pieces.length > 1 ? 's' : ''}</b> depuis ${esc(label)}${esc(where)} : ${sumQty(pieces)} pièces, dans la liste ${lnames}.`;
  if (keptCh) html += ` Chants saisis à la main repris pour ${keptCh} ligne${keptCh > 1 ? 's' : ''}.`;
  if (o.extraHtml) html += o.extraHtml;
  if (p.skipped) html += ` ${p.skipped} ligne(s) sans longueur, largeur ou quantité ont été ignorées.`;
  if (!p.header) html += ` Aucun en-tête reconnu : colonnes lues dans l'ordre Désignation, Longueur, Largeur, Quantité, Matériau.`;
  if (created.length) html += `<ul>${created.map(pn => `<li>Matériau « ${esc(pn.mat)} » ajouté aux panneaux bruts en 2800 × 2070 mm${pn.veine ? ', veiné' : ''} : vérifiez ses dimensions.</li>`).join('')}</ul>`;
  showMsg(created.length || p.skipped ? 'warn' : 'ok', html);
  renderAll(); changed();
  return true;
}
function applyImport(rows, replaceAll, label) { return commitImport(parseRows(rows), { label, mode: 'paste', listId: lastListId(), replaceAll }); }
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const d = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === d) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function decodeText(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch (e) { return new TextDecoder('windows-1252').decode(buf); }
}
async function importFile(file) {
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith('.json')) return openProject(file);
    const buf = await file.arrayBuffer();
    let parsed, where = '';
    if (/\.(csv|txt)$/.test(name)) parsed = parseRows(parseCSV(decodeText(buf)));
    else if (window.XLSX) {
      const wb = XLSX.read(buf, { type: 'array' });
      const b = bestSheet(wb);
      if (b) { parsed = b.p; if (wb.SheetNames.length > 1) where = `, feuille « ${b.sn} »`; }
      else { parsed = { items: [], skipped: 0, header: false }; where = ` (feuilles lues : ${wb.SheetNames.join(', ')})`; }
    } else throw new Error("le lecteur Excel (xlsx.full.min.js) n'a pas pu être chargé. Vérifiez la connexion internet ou que le fichier xlsx.full.min.js est à côté du programme, ou enregistrez la liste en CSV.");
    const replaceAll = $('#importReplace').checked;
    const base = file.name.replace(/\.[^.]+$/, '').trim();
    // Nom du chantier repris du premier fichier importé, sauf s'il a été saisi à la main.
    const autoOk = (replaceAll || state.example || !String(state.project || '').trim()) && (state.example || !String(state.project || '').trim() || state.autoName);
    if (commitImport(parsed, { label: `« ${file.name} »`, where, mode: 'file', listName: base, replaceAll }) && autoOk) {
      state.project = base; state.autoName = true;
      $('#proj').value = state.project; save();
    }
  } catch (err) {
    const locked = err && (err.name === 'NotReadableError' || err.name === 'NotFoundError');
    showMsg('err', locked
      ? `<b>Impossible de lire « ${esc(file.name)} ».</b> Le fichier est sans doute ouvert dans Excel ou dans un autre logiciel : fermez-le, puis recommencez l'import.`
      : `<b>Import impossible</b> : ${esc(err.message)}`);
  }
}
/* ---------- Réception d'un envoi d'Aleker (ou du générateur de caissons) ----------
   La liste prend le nom du document Aleker : un nouvel envoi du même meuble remplace sa liste
   (chants saisis à la main repris). Les formats de panneaux d'Aleker servent aux matériaux nouveaux.
   Le générateur de caissons (SketchUp) envoie de la même façon une liste nommée comme son projet (colonne « Liste »),
   avec le repère de chaque pièce et ses programmes CN. */
let lastAleker = null;
async function importAleker(pl) {
  if (!pl) return;
  while (running) await new Promise(r => setTimeout(r, 100));
  const log = s => { try { window.opticoupe.alekerLog(s); } catch (e) {} };
  const qui = pl.source === 'caissons' ? 'du générateur de caissons' : "d'Aleker";
  if (pl.error) {
    showMsg('err', `<b>Envoi ${qui} illisible</b> : ${esc(pl.error)}. Le détail est noté dans le journal (menu Aide › Dossier des données › aleker-journal.txt).`);
    log('Erreur : ' + pl.error); return;
  }
  lastAleker = pl;
  const base = String(pl.name || 'Aleker').replace(/\.[^.]+$/, '').trim() || 'Aleker';
  const p = parseRows(parseCSV(decodeText(pl.data)));
  if (!p.items.length) {
    showMsg('err', `<b>Aucune pièce reçue ${qui}</b> pour « ${esc(base)} ». Vérifiez que le document contient des panneaux, puis renvoyez la liste.`);
    log('Aucune pièce lue dans ' + pl.name); return;
  }
  // Formats de panneaux envoyés par Aleker, pour les matériaux qui n'existent pas encore ici
  const fmts = new Map();
  if (pl.panelsData) {
    const rows = parseCSV(decodeText(pl.panelsData)).filter(r => r.some(v => String(v).trim()));
    const hm = headerMap(rows[0] || []);
    if (hm.L !== undefined && hm.W !== undefined && hm.mat !== undefined) rows.slice(1).forEach(r => {
      const L = num(r[hm.L]), W = num(r[hm.W]), mat = matKey(r[hm.mat], hm.ep !== undefined ? num(r[hm.ep]) : NaN);
      if (!(L > 0 && W > 0) || !mat) return;
      const k = norm(mat); if (!fmts.has(k)) fmts.set(k, { mat, sizes: [] });
      const s = fmts.get(k).sizes; const a = Math.max(L, W), b = Math.min(L, W);
      if (!s.some(x => x.L === a && x.W === b)) s.push({ L: a, W: b });
    });
  }

  const fromAleker = [], kept = [];
  for (const [k, f] of fmts) {
    if (!p.items.some(it => norm(it.matText) === k)) continue;
    const ex = state.panels.filter(pn => norm(pn.mat) === k);
    if (ex.length) { if (!ex.some(pn => f.sizes.some(s => s.L === pn.L && s.W === pn.W))) kept.push(`${esc(ex[0].mat)} : ${fmt(ex[0].L)} × ${fmt(ex[0].W)} ici, ${f.sizes.map(s => `${fmt(s.L)} × ${fmt(s.W)}`).join(' ou ')} dans Aleker`); continue; }
    const veine = p.items.some(it => norm(it.matText) === k && it.filExplicit && it.fil);
    f.sizes.forEach(s => state.panels.push({ id: uid(), mat: f.mat, L: s.L, W: s.W, qty: '', veine }));
    fromAleker.push(`${esc(f.mat)} : ${f.sizes.map(s => `${fmt(s.L)} × ${fmt(s.W)}`).join(', ')}${veine ? ', veiné' : ''}`);
  }
  let extra = '';
  if (fromAleker.length) extra += `<ul>${fromAleker.map(t => `<li>Panneau repris d'Aleker · ${t}</li>`).join('')}</ul>`;
  if (kept.length) extra += `<ul>${kept.map(t => `<li>Format conservé · ${t}</li>`).join('')}</ul>`;
  const others = state.example ? 0 : state.lists.filter(l => norm(l.name) !== norm(base) && state.pieces.some(x => x.list === l.id)).length;
  if (others) extra += `<p style="margin:8px 0 0">Ce chantier contient d'autres listes. Si cet envoi concerne un autre chantier : <button type="button" id="alekerSolo">Ne garder que « ${esc(base)} »</button></p>`;
  const autoOk = state.example || !String(state.project || '').trim() || (state.autoName && !others);
  const ok = commitImport(p, { label: `« ${base} » (envoi ${qui})`, where: '', mode: 'file', listName: base, extraHtml: extra });
  if (!ok) return;
  if (autoOk) { state.project = base; state.autoName = true; $('#proj').value = base; save(); }
  const solo$ = document.getElementById('alekerSolo');
  // Autre chantier : on retire les autres listes, sans réimporter (les chants saisis restent)
  if (solo$) solo$.onclick = () => {
    const keep = listByName(base, false);
    if (!keep) return;
    state.lists = [keep]; state.pieces = state.pieces.filter(x => x.list === keep.id);
    state.project = base; state.autoName = true;
    renderAll(); changed();
    showMsg('ok', `Seule la liste « ${esc(base)} » a été gardée : nouveau chantier « ${esc(base)} ».`);
    runOptimize(false, false);
  };
  log(`Import : ${p.items.length} lignes (${sumQty(p.items)} pièces) dans la liste « ${base} »${fromAleker.length ? ' ; panneaux repris : ' + fromAleker.length : ''}`);
  await runOptimize(false, false);
}

async function openProject(file) {
  try {
    const o = JSON.parse(decodeText(await file.arrayBuffer()));
    if (!o || !Array.isArray(o.pieces) || !Array.isArray(o.panels)) throw new Error("ce fichier n'est pas un projet SawPlan.");
    state = normalizeState(o); state.example = false; renderAll(); save(); clearResults();
    showMsg('ok', `Projet « ${esc(state.project || file.name)} » ouvert.`);
  } catch (err) { showMsg('err', `Ouverture impossible : ${esc(err.message)}`); }
}

/* ---------- Exports (version locale uniquement : téléchargements) ---------- */
const HEAD = ['Désignation', 'Longueur', 'Largeur', 'Quantité', 'Matériau', 'Fil (oui/non)', 'Chants longueur (0-2)', 'Chants largeur (0-2)', 'Liste'];
const pieceRow = p => [p.name, p.L, p.W, p.qty, p.mat, p.fil ? 'oui' : 'non', p.chL, p.chW, listInfo(p.list).name];
// Nom de fichier lisible tiré du chantier (ex. « Ensemble mural - plan de coupe.pdf »)
const slug = () => (String(state.project || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 80) || 'SawPlan');
function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function downloadXlsx(sheets, filename) {
  if (!window.XLSX) { showMsg('err', "Export Excel indisponible : le fichier xlsx.full.min.js est introuvable et internet n'est pas accessible."); return; }
  const wb = XLSX.utils.book_new();
  sheets.forEach(([name, aoa, cols]) => { const ws = XLSX.utils.aoa_to_sheet(aoa); if (cols) ws['!cols'] = cols.map(wch => ({ wch })); XLSX.utils.book_append_sheet(wb, ws, name); });
  XLSX.writeFile(wb, filename);
}
const LIST_COLS = [28, 10, 10, 9, 26, 12, 20, 20, 24];
function bindFiles() {
  $('#fileImport').addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f); e.target.value = ''; });
  $('#fileProject').addEventListener('change', e => { const f = e.target.files[0]; if (f) openProject(f); e.target.value = ''; });
  const sec = $('#secPieces');
  sec.addEventListener('dragover', e => { e.preventDefault(); sec.classList.add('drag'); });
  sec.addEventListener('dragleave', e => { if (!sec.contains(e.relatedTarget)) sec.classList.remove('drag'); });
  sec.addEventListener('drop', e => {
    e.preventDefault(); sec.classList.remove('drag');
    const f = e.dataTransfer.files[0];
    if (!f) return;
    if (DESKTOP && window.opticoupe.notePath) window.opticoupe.notePath(f);
    importFile(f);
  });
  // Version bureau : boîtes « Ouvrir » de Windows qui partent du dernier dossier utilisé.
  if (DESKTOP && window.opticoupe.openFile) {
    const hook = (sel, kind, fn) => {
      const lab = document.querySelector(sel);
      const go = async e => {
        e.preventDefault();
        const r = await window.opticoupe.openFile(kind);
        if (!r) return;
        if (r.error) {
          showMsg('err', r.error === 'locked'
            ? `<b>Impossible de lire « ${esc(r.name)} ».</b> Le fichier est sans doute ouvert dans Excel ou dans un autre logiciel : fermez-le, puis recommencez.`
            : `<b>Ouverture impossible</b> : ${esc(r.error)}`);
          return;
        }
        fn(new File([r.data], r.name));
      };
      lab.tabIndex = 0;
      lab.addEventListener('click', go);
      lab.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
    };
    hook('label[for="fileImport"]', 'import', importFile);
    hook('label[for="fileProject"]', 'project', openProject);
  }
  $('#btnTemplate').onclick = () => downloadXlsx([['Liste de débit', [HEAD,
    ['Côté caisson', 720, 560, 2, 'Mélaminé blanc 19 mm', 'oui', 1, 0],
    ['Tablette', 762, 520, 3, 'Mélaminé blanc 19 mm', 'oui', 1, 0],
    ['Porte', 716, 397, 2, 'Chêne plaqué 19 mm', 'oui', 2, 2]], LIST_COLS]], 'modele_liste_de_debit.xlsx');
  $('#btnExportList').onclick = () => downloadXlsx([['Liste de débit', [HEAD, ...state.pieces.map(pieceRow)], LIST_COLS]], `${slug()} - liste de débit.xlsx`);
  $('#btnSaveJson').onclick = () => downloadBlob(new Blob([JSON.stringify({ ...state, example: false }, null, 1)], { type: 'application/json' }), `${slug()}.json`);
  let arm = null; const bn = $('#btnNew');
  const disarm = () => { clearTimeout(arm); arm = null; bn.textContent = 'Nouveau projet'; bn.classList.remove('danger-confirm'); };
  bn.onclick = () => {
    if (!arm) { bn.textContent = 'Confirmer : tout effacer'; bn.classList.add('danger-confirm'); arm = setTimeout(disarm, 4000); return; }
    disarm();
    const l0 = { id: uid(), name: '' };
    state = { example: false, project: '', lists: [l0], params: { ...state.params }, panels: [{ id: uid(), mat: 'Panneau 19 mm', L: 2800, W: 2070, qty: '', veine: false }], pieces: [] };
    state.pieces = [newPiece()];
    state.pieces[0].mat = 'Panneau 19 mm'; state.pieces[0].list = l0.id;
    $('#importMsg').hidden = true; renderAll(); save(); clearResults();
  };
  $('#btnExample').onclick = () => { state = exampleState(); $('#importMsg').hidden = true; renderAll(); save(); runOptimize(); };
}
