// SawPlan – application de bureau (Electron)
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, session, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

app.setAppUserModelId('be.menuiserie.sawplan');
// Profil de test séparé (variable SAWPLAN_PROFIL) : les essais ne touchent jamais aux données réelles.
if (process.env.SAWPLAN_PROFIL) app.setPath('userData', process.env.SAWPLAN_PROFIL);
// Une seule fenêtre : un second lancement (par ex. depuis Aleker) transmet ses arguments à la fenêtre ouverte.
const gotLock = app.requestSingleInstanceLock({ argv: process.argv, cwd: process.cwd() });
if (!gotLock) app.quit();

// Ancien nom du programme (Opticoupe) : au premier démarrage de SawPlan, on recopie le chantier en cours,
// les réglages d'étiquettes, le dernier dossier et le journal Aleker. L'ancien dossier reste intact (sauvegarde).
if (gotLock && !process.env.SAWPLAN_PROFIL) {
  try {
    const neu = app.getPath('userData'), old = path.join(app.getPath('appData'), 'Opticoupe');
    if (!fs.existsSync(path.join(neu, 'Local Storage')) && fs.existsSync(path.join(old, 'Local Storage'))) {
      fs.mkdirSync(neu, { recursive: true });
      fs.cpSync(path.join(old, 'Local Storage'), path.join(neu, 'Local Storage'), { recursive: true });
      for (const f of ['dossiers.json', 'aleker-journal.txt']) {
        if (fs.existsSync(path.join(old, f))) fs.copyFileSync(path.join(old, f), path.join(neu, f));
      }
    }
  } catch (e) { /* reprise impossible : SawPlan démarre avec l'exemple, l'ancien dossier reste disponible */ }
}

let win = null;
const docs = () => app.getPath('documents');
const safeName = n => String(n || 'sawplan').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
const FILTERS = {
  xlsx: [{ name: 'Classeur Excel', extensions: ['xlsx'] }],
  json: [{ name: 'Projet SawPlan', extensions: ['json'] }],
  pdf: [{ name: 'Document PDF', extensions: ['pdf'] }],
};

// Dernier dossier utilisé (import, ouverture ou enregistrement), mémorisé entre deux sessions.
let lastDir = null;
const prefsFile = () => path.join(app.getPath('userData'), 'dossiers.json');
function loadPrefs() { try { lastDir = JSON.parse(fs.readFileSync(prefsFile(), 'utf8')).lastDir || null; } catch (e) { lastDir = null; } }
function getLastDir() { try { if (lastDir && fs.statSync(lastDir).isDirectory()) return lastDir; } catch (e) {} return docs(); }
function rememberDir(p) {
  if (!p) return;
  let d = p;
  try { if (!fs.statSync(p).isDirectory()) d = path.dirname(p); } catch (e) { d = path.dirname(p); }
  lastDir = d;
  try { fs.writeFileSync(prefsFile(), JSON.stringify({ lastDir })); } catch (e) {}
}
const OPEN_FILTERS = {
  import: [{ name: 'Listes de débit (Excel, CSV)', extensions: ['xlsx', 'xls', 'xlsm', 'ods', 'csv', 'txt'] }, { name: 'Tous les fichiers', extensions: ['*'] }],
  project: [{ name: 'Projet SawPlan', extensions: ['json'] }],
};

const inch = mm => mm / 25.4;
const escHtml = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Plan de coupe : A4 portrait, pied de page avec le chantier et la pagination.
// Étiquettes : format exact du support (planche A4 ou étiquette de rouleau), sans marge.
function pdfOptions(o) {
  if (o.kind === 'labels') {
    return { printBackground: true, preferCSSPageSize: true, pageSize: { width: inch(o.w), height: inch(o.h) }, margins: { top: 0, bottom: 0, left: 0, right: 0 } };
  }
  const proj = escHtml(o.project);
  return {
    printBackground: true, pageSize: 'A4', landscape: false,
    margins: { top: inch(10), bottom: inch(14), left: inch(10), right: inch(10) },
    displayHeaderFooter: true, headerTemplate: '<div></div>',
    footerTemplate: `<div style="width:100%;font-size:8px;font-family:'Segoe UI',Arial,sans-serif;color:#555;padding:0 10mm;display:flex;justify-content:space-between"><span>SawPlan${proj ? ' · ' + proj : ''}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  };
}
function printOptions(o) {
  if (o.kind === 'labels') {
    const a4 = Math.round(o.w) === 210 && Math.round(o.h) === 297;
    return { printBackground: true, margins: { marginType: 'none' }, pageSize: a4 ? 'A4' : { width: Math.round(o.w * 1000), height: Math.round(o.h * 1000) } };
  }
  return { printBackground: true, landscape: false, pageSize: 'A4' };
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600,
    title: 'SawPlan',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f1412' : '#eef1ef',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false,
    },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  // Aucun lien ne doit remplacer l'application : les liens web s'ouvrent dans le navigateur.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); });
  win.on('closed', () => { win = null; });
}

function buildMenu() {
  const send = a => () => win && win.webContents.send('menu', a);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Fichier', submenu: [
      { label: 'Optimiser la découpe', accelerator: 'F5', click: send('run') },
      { type: 'separator' },
      { label: 'Imprimer le plan…', accelerator: 'CmdOrCtrl+P', click: send('print') },
      { label: 'Exporter le plan en PDF…', accelerator: 'CmdOrCtrl+Shift+P', click: send('pdf') },
      { label: 'Étiquettes…', accelerator: 'CmdOrCtrl+E', click: send('labels') },
      { type: 'separator' },
      { label: 'Quitter', role: 'quit' },
    ] },
    { label: 'Édition', submenu: [
      { label: 'Annuler', role: 'undo' }, { label: 'Rétablir', role: 'redo' }, { type: 'separator' },
      { label: 'Couper', role: 'cut' }, { label: 'Copier', role: 'copy' }, { label: 'Coller', role: 'paste' },
      { label: 'Tout sélectionner', role: 'selectAll' },
    ] },
    { label: 'Affichage', submenu: [
      { label: 'Taille normale', role: 'resetZoom' }, { label: 'Zoom avant', role: 'zoomIn' }, { label: 'Zoom arrière', role: 'zoomOut' },
      { type: 'separator' }, { label: 'Plein écran', role: 'togglefullscreen' },
    ] },
    { label: 'Aide', submenu: [
      { label: 'À propos de SawPlan', click: () => dialog.showMessageBox(win, {
        type: 'info', title: 'À propos', message: `SawPlan ${app.getVersion()}`,
        detail: 'Optimisation de débit de panneaux pour la menuiserie.\nVos données sont enregistrées automatiquement sur cet ordinateur.\nPour une sauvegarde, utilisez « Enregistrer le projet ».',
      }) },
      { label: 'Dossier des données', click: () => shell.openPath(app.getPath('userData')) },
    ] },
  ]));
}

/* ---------- Envoi depuis Aleker (configuration d'optimisation « SAWPLAN.INI ») ----------
   Aleker écrit la liste de débit ({SceneFilename}.csv) et les formats de panneaux, puis lance :
   SawPlan.exe --aleker="<liste>" --panneaux="<panneaux>"
   Le générateur de caissons (SketchUp) envoie sa liste de la même façon : SawPlan.exe --caissons="<liste>.csv"
   (colonnes « Repère caisson » et « Programmes CN » en plus, imprimées sur les étiquettes). */
let pendingAleker = null, rendererReady = false;
function journal(lines) {
  try {
    const f = path.join(app.getPath('userData'), 'aleker-journal.txt');
    let old = ''; try { old = fs.readFileSync(f, 'utf8'); } catch (e) {}
    if (old.length > 60000) old = old.slice(-40000);
    fs.writeFileSync(f, old + `\n[${new Date().toLocaleString('fr-BE')}]\n` + [].concat(lines).join('\n') + '\n');
  } catch (e) {}
}
function alekerArgs(argv) {
  const a = (argv || []).map(String);
  const get = k => {
    const i = a.findIndex(x => x.toLowerCase() === '--' + k || x.toLowerCase().startsWith('--' + k + '='));
    if (i < 0) return null;
    const v = a[i].includes('=') ? a[i].slice(a[i].indexOf('=') + 1) : a[i + 1];
    return v ? v.replace(/^"+|"+$/g, '') : null;
  };
  const pieces = get('aleker');
  if (pieces) return { pieces, panels: get('panneaux'), source: 'aleker' };
  const caissons = get('caissons');
  return caissons ? { pieces: caissons, panels: null, source: 'caissons' } : null;
}
function deliverAleker(a, cwd) {
  const abs = p => p && !path.isAbsolute(p) ? path.resolve(cwd || process.cwd(), p) : p;
  const fp = abs(a.pieces), pp = abs(a.panels);
  const info = f => { try { return `${f} (${fs.statSync(f).size} octets)`; } catch (e) { return `${f} : INTROUVABLE`; } };
  const qui = a.source === 'caissons' ? 'Envoi reçu du générateur de caissons (SketchUp)' : "Envoi reçu d'Aleker";
  journal([qui, 'Liste : ' + info(fp), 'Panneaux : ' + (pp ? info(pp) : 'aucun'), 'Dossier de travail : ' + (cwd || process.cwd())]);
  let payload;
  try {
    payload = { name: path.basename(fp), data: fs.readFileSync(fp), source: a.source };
    if (pp) { try { payload.panelsData = fs.readFileSync(pp); } catch (e) { journal('Panneaux illisibles : ' + e.message); } }
  } catch (err) {
    payload = { name: path.basename(fp || ''), source: a.source, error: err.code === 'ENOENT' ? 'fichier introuvable : ' + fp : err.message };
  }
  if (win && rendererReady) win.webContents.send('aleker', payload); else pendingAleker = payload;
}

app.on('second-instance', (_e, argv, wd, extra) => {
  if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
  const a = alekerArgs((extra && extra.argv) || argv);
  if (a) deliverAleker(a, (extra && extra.cwd) || wd);
});

app.whenReady().then(() => {
  if (!gotLock) return; // second lancement : la fenêtre déjà ouverte a reçu ses arguments
  loadPrefs();
  buildMenu();
  // Fichiers Excel / projet : boîte « Enregistrer sous » ouverte dans le dernier dossier utilisé.
  session.defaultSession.on('will-download', (_e, item) => {
    const name = safeName(item.getFilename()), ext = path.extname(name).slice(1).toLowerCase();
    item.setSaveDialogOptions({ title: 'Enregistrer le fichier', defaultPath: path.join(getLastDir(), name), filters: FILTERS[ext] || [] });
    item.once('done', (_ev, st) => { if (st === 'completed') rememberDir(item.getSavePath()); });
  });
  ipcMain.handle('export-pdf', async (e, name, o = {}) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    const title = o.kind === 'labels' ? 'Exporter les étiquettes en PDF' : 'Exporter le plan de coupe en PDF';
    const r = await dialog.showSaveDialog(w, { title, defaultPath: path.join(getLastDir(), safeName(name)), filters: FILTERS.pdf });
    if (r.canceled || !r.filePath) return { ok: false };
    rememberDir(r.filePath);
    const data = await e.sender.printToPDF(pdfOptions(o));
    fs.writeFileSync(r.filePath, data);
    shell.openPath(r.filePath);
    return { ok: true, path: r.filePath };
  });
  // Import / ouverture : boîte « Ouvrir » qui part du dernier dossier utilisé.
  ipcMain.handle('open-file', async (e, kind) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showOpenDialog(w, {
      title: kind === 'project' ? 'Ouvrir un projet SawPlan' : 'Importer une liste de débit',
      defaultPath: getLastDir(), properties: ['openFile'], filters: OPEN_FILTERS[kind] || OPEN_FILTERS.import,
    });
    if (r.canceled || !r.filePaths.length) return null;
    const f = r.filePaths[0];
    rememberDir(f);
    try { return { name: path.basename(f), data: fs.readFileSync(f) }; }
    catch (err) { return { name: path.basename(f), error: ['EBUSY', 'EPERM', 'EACCES'].includes(err.code) ? 'locked' : err.message }; }
  });
  ipcMain.on('note-path', (_e, p) => { if (typeof p === 'string' && p) rememberDir(p); });
  ipcMain.handle('aleker-pending', () => { rendererReady = true; const p = pendingAleker; pendingAleker = null; return p; });
  ipcMain.on('aleker-log', (_e, line) => journal(String(line).slice(0, 2000)));
  const first = alekerArgs(process.argv);
  if (first) deliverAleker(first, process.cwd());
  ipcMain.handle('print', (e, o = {}) => new Promise(res => e.sender.print(printOptions(o), ok => res(ok))));
  createWindow();
});
app.on('window-all-closed', () => app.quit());
