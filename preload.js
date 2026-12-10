const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('launcher', {
  games: () => ipcRenderer.sendSync('games'),
  play: id => ipcRenderer.send('play', id),
  quit: () => ipcRenderer.send('quit'),
  tz: () => ipcRenderer.sendSync('tz'),
  cfg: () => ipcRenderer.sendSync('cfg'),
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
  removeFolder: f => ipcRenderer.invoke('remove-folder', f),
  pickExe: () => ipcRenderer.invoke('pick-exe'),
  rescan: () => ipcRenderer.invoke('rescan'),
  setHidden: (id, hide) => ipcRenderer.invoke('set-hidden', id, hide),
  setStartup: on => ipcRenderer.invoke('set-startup', on),
  onNew: cb => ipcRenderer.on('new-games', (e, ids) => cb(ids)),
  onUpdate: cb => ipcRenderer.on('games-updated', (e, games) => cb(games)),
});
