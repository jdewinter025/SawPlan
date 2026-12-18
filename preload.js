// Pont minimal et sûr entre la page et Windows (impression, PDF, fichiers, menus).
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('opticoupe', {
  desktop: true,
  print: opts => ipcRenderer.invoke('print', opts || {}),
  exportPDF: (name, opts) => ipcRenderer.invoke('export-pdf', name, opts || {}),
  openFile: kind => ipcRenderer.invoke('open-file', kind),
  // Fichier glissé-déposé : on retient son dossier pour les prochains enregistrements.
  notePath: file => { try { const p = webUtils.getPathForFile(file); if (p) ipcRenderer.send('note-path', p); } catch (e) {} },
  onMenu: cb => ipcRenderer.on('menu', (_e, action) => cb(action)),
  // Envois depuis Aleker : celui reçu au démarrage, puis les suivants
  alekerPending: () => ipcRenderer.invoke('aleker-pending'),
  onAleker: cb => ipcRenderer.on('aleker', (_e, payload) => cb(payload)),
  alekerLog: line => ipcRenderer.send('aleker-log', line),
});
