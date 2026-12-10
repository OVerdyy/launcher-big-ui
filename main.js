// Processo principal do Electron: escaneia os jogos, abre em tela cheia, busca arte que falta e lanca o jogo.
const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const fs = require('fs');
if (!app.requestSingleInstanceLock()) app.quit();
const { spawn, execFileSync } = require('child_process');
const path = require('path'), { pathToFileURL } = require('url');
// Tudo do usuario fica em Documentos\Launcher Big UI (no .exe). Rodando do codigo-fonte, usa a pasta do projeto.
app.setName('Launcher Big UI');
const USER_DIR = app.isPackaged ? path.join(app.getPath('documents'), 'Launcher Big UI') : __dirname;
process.env.LAUNCHER_DIR = USER_DIR;
function setupUserDir() {
  if (!app.isPackaged) return;
  fs.mkdirSync(path.join(USER_DIR, 'arte-manual'), { recursive: true });
  const put = (f, txt, always) => { const p = path.join(USER_DIR, f); if (always || !fs.existsSync(p)) fs.writeFileSync(p, txt); };
  // primeira vez: comeca com a lista que veio no .exe (jogo que nao existe neste PC e ignorado)
  let seed = '[\n]\n'; try { seed = fs.readFileSync(path.join(__dirname, 'games.custom.json'), 'utf8'); } catch {}
  put('games.custom.json', seed);
  put('LEIA-ME.txt', [
    'LAUNCHER BIG UI - pasta de dados', '',
    'games.custom.json  jogos soltos (.exe). Exemplo:',
    '  [ { "name": "Meu Jogo", "exe": "D:\\\\Jogos\\\\MeuJogo\\\\jogo.exe" } ]',
    'arte-manual\\      <id>-fundo.jpg / <id>-capa.jpg / <id>-logo.png trocam a arte de qualquer jogo',
    'steamgriddb.key    chave gratis do steamgriddb.com (arte de jogo fora da Steam)',
    'cache\\            artes baixadas da internet (pode apagar, ele baixa de novo)', '',
    'IDs dos jogos encontrados neste PC:', ...raw.map(g => '  ' + g.id.padEnd(52) + g.name), ''].join('\r\n'), true);
}
const { scan } = require('./src/scanner.js');
const { fillMissing } = require('./src/artfetch.js');
const { applyManual } = require('./src/manual.js');
const { scanFolders, niceName } = require('./src/folders.js');
const { getDetails } = require('./src/details.js');

// Configuracao do usuario (pastas de jogos, escondidos, iniciar com o Windows)
const CFG_FILE = path.join(USER_DIR, 'config.json');
let cfg = { folders: [], hidden: [], startup: false, known: null, favorites: [], played: {}, hideWhilePlaying: true, sounds: true, lite: false };
try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')) }; } catch {}
const saveCfg = () => { try { fs.mkdirSync(USER_DIR, { recursive: true }); fs.writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 2)); } catch (e) { console.warn('config:', e.message); } };

function load() {
  const base = scan(), used = new Set(base.filter(g => g.exec).map(g => g.exec.path.toLowerCase()));
  const dirs = base.filter(g => g.dir).map(g => g.dir.toLowerCase());
  const extra = scanFolders(cfg.folders).filter(g => !used.has(g.exec.path.toLowerCase()) && !dirs.some(d => g.dir.toLowerCase().startsWith(d)));
  return applyManual([...base, ...extra]);
}
// Jogos que o launcher nunca tinha visto (cfg.known guarda os ids ja vistos). Na 1a vez nao avisa nada.
function fresh() {
  const first = !Array.isArray(cfg.known), known = new Set(cfg.known || []);
  const out = first ? [] : raw.filter(g => !known.has(g.id) && !cfg.hidden.includes(g.id));
  cfg.known = [...new Set([...(cfg.known || []), ...raw.map(g => g.id)])]; saveCfg();
  return out;
}
function rescan() {
  raw = load();
  const novos = fresh().map(g => g.name);
  if (win && !win.isDestroyed()) win.webContents.send('games-updated', view());
  art();
  return novos;
}

const toUrl = p => (p ? pathToFileURL(p).href : null);
let raw = [], win = null;
const view = () => raw.filter(g => !cfg.hidden.includes(g.id)).map(g => ({ id: g.id, name: g.name, store: g.store, sizeGB: g.sizeGB, lastPlayed: Math.max(g.lastPlayed || 0, (cfg.played || {})[g.id] || 0), fav: (cfg.favorites || []).includes(g.id),
  hero: toUrl(g.art && g.art.hero), cover: toUrl(g.art && g.art.cover), logo: toUrl(g.art && g.art.logo) }));

ipcMain.on('games', e => { e.returnValue = view(); });
ipcMain.on('play', (e, id) => {
  const g = raw.find(x => x.id === id); if (!g) return;
  cfg.played = { ...(cfg.played || {}), [id]: Date.now() }; saveCfg();
  if (g.exec) spawn(g.exec.path, g.exec.args || [], { cwd: path.dirname(g.exec.path), detached: true, stdio: 'ignore' }).unref();
  else if (/^(steam|battlenet|com\.epicgames\.launcher):\/\//.test(g.launch)) shell.openExternal(g.launch);
  if (cfg.hideWhilePlaying) watchGame(g);
});

// Modo console: some enquanto o jogo roda e volta quando ele fecha (olha os processos dentro da pasta do jogo)
let watching = null;
function gameRunning(dir) {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath } | ForEach-Object { $_.ExecutablePath }"], { encoding: 'utf8', timeout: 15000, windowsHide: true });
    const d = dir.toLowerCase().replace(/\//g, '\\');
    return out.split(/\r?\n/).some(l => l.toLowerCase().startsWith(d));
  } catch { return false; }
}
function watchGame(g) {
  const dir = g.exec ? path.dirname(g.exec.path) : g.dir; if (!dir || !win) return;
  clearInterval(watching); let seen = false, tries = 0;
  setTimeout(() => { if (win && !win.isDestroyed()) win.minimize(); }, 2500);
  watching = setInterval(() => {
    tries++;
    const on = gameRunning(dir);
    if (on) seen = true;
    if ((seen && !on) || (!seen && tries > 36)) { // fechou, ou nao abriu em ~3 min
      clearInterval(watching); watching = null;
      if (win && !win.isDestroyed()) { win.restore(); win.show(); win.focus(); win.webContents.send('back-from-game'); }
    }
  }, 5000);
}
ipcMain.on('quit', () => app.quit());

// Menu de opcoes
ipcMain.on('cfg', e => { e.returnValue = { ...cfg, all: raw.map(g => ({ id: g.id, name: g.name, store: g.store })) }; });
ipcMain.handle('pick-folder', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta onde ficam os jogos', properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  if (!cfg.folders.includes(r.filePaths[0])) cfg.folders.push(r.filePaths[0]);
  saveCfg(); return rescan();
});
ipcMain.handle('remove-folder', (e, f) => { cfg.folders = cfg.folders.filter(x => x !== f); saveCfg(); return rescan(); });
ipcMain.handle('pick-exe', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha o .exe do jogo', properties: ['openFile'], filters: [{ name: 'Jogo', extensions: ['exe'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const exe = r.filePaths[0], f = path.join(USER_DIR, 'games.custom.json');
  let arr = []; try { arr = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
  if (!arr.some(g => (g.exe || '').toLowerCase() === exe.toLowerCase())) arr.push({ name: niceName(path.basename(path.dirname(exe))), exe });
  fs.writeFileSync(f, JSON.stringify(arr, null, 2)); return rescan();
});
ipcMain.handle('rescan', () => rescan());
ipcMain.handle('set-opt', (e, k, v) => { if (['hideWhilePlaying', 'sounds', 'lite'].includes(k)) { cfg[k] = !!v; saveCfg(); } return cfg[k]; });
ipcMain.handle('toggle-fav', (e, id) => {
  const f = new Set(cfg.favorites || []); f.has(id) ? f.delete(id) : f.add(id); cfg.favorites = [...f]; saveCfg();
  if (win) win.webContents.send('games-updated', view()); return f.has(id);
});
ipcMain.handle('open-folder', (e, id) => { const g = raw.find(x => x.id === id); const d = g && (g.dir || (g.exec && path.dirname(g.exec.path))); if (d) shell.openPath(d); return !!d; });
ipcMain.handle('steam-action', (e, id, act) => { const g = raw.find(x => x.id === id); if (!g || !g.appid || !['validate', 'uninstall'].includes(act)) return false; shell.openExternal(`steam://${act}/${g.appid}`); return true; });
ipcMain.handle('set-art', async (e, id, kind) => {
  const r = await dialog.showOpenDialog(win, { title: kind === 'capa' ? 'Escolha a capa (vertical)' : 'Escolha o fundo (horizontal)', properties: ['openFile'], filters: [{ name: 'Imagem', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
  if (r.canceled || !r.filePaths[0]) return false;
  const dir = path.join(USER_DIR, 'arte-manual'); fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.startsWith(id + '-' + kind + '.')) try { fs.unlinkSync(path.join(dir, f)); } catch {}
  fs.copyFileSync(r.filePaths[0], path.join(dir, `${id}-${kind}${path.extname(r.filePaths[0]).toLowerCase()}`));
  raw = load(); if (win) win.webContents.send('games-updated', view()); return true;
});
ipcMain.handle('details', (e, id) => { const g = raw.find(x => x.id === id); return g ? getDetails(g, path.join(USER_DIR, 'cache')) : null; });
ipcMain.handle('open-url', (e, u) => { if (/^https:\/\/github\.com\/OVerdyy\/launcher-big-ui\//.test(u)) shell.openExternal(u); });
ipcMain.on('opts', e => { e.returnValue = { sounds: cfg.sounds, lite: cfg.lite, hideWhilePlaying: cfg.hideWhilePlaying, version: app.getVersion() }; });

// Versao nova no GitHub?
async function checkUpdate() {
  try {
    const r = await fetch('https://api.github.com/repos/OVerdyy/launcher-big-ui/releases/latest', { headers: { 'User-Agent': 'LauncherBigUI' } });
    if (!r.ok) return; const j = await r.json();
    const v = (j.tag_name || '').replace(/^v/, ''), cur = app.getVersion();
    const n = s => s.split('.').map(Number); const [a, b] = [n(v), n(cur)];
    const newer = a.some((x, i) => x !== b[i]) && (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) > 0;
    if (newer && win && !win.isDestroyed()) win.webContents.send('update', { version: v, url: j.html_url });
  } catch {}
}
ipcMain.handle('set-hidden', (e, id, hide) => {
  cfg.hidden = cfg.hidden.filter(x => x !== id); if (hide) cfg.hidden.push(id);
  saveCfg(); if (win) win.webContents.send('games-updated', view()); return true;
});
ipcMain.handle('set-startup', (e, on) => {
  cfg.startup = !!on; saveCfg();
  try { app.setLoginItemSettings({ openAtLogin: cfg.startup, path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath }); } catch {}
  return cfg.startup;
});
// Fuso do Windows (o do Chromium pode errar horario de verao do Brasil): minutos a somar no UTC
let tzOffset = null;
try { const m = execFileSync('powershell', ['-NoProfile', '-Command', "(Get-Date).ToString('zzz')"], { encoding: 'utf8', timeout: 5000 }).trim().match(/^([+-])(\d\d):(\d\d)$/);
  if (m) tzOffset = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])); } catch {}
ipcMain.on('tz', e => { e.returnValue = tzOffset; });

// Busca na internet a arte de quem nao tem e avisa a tela quando chegar
async function art() {
  try {
    const n = await fillMissing(raw, path.join(USER_DIR, 'cache'), path.join(USER_DIR, 'steamgriddb.key'));
    if (n && win && !win.isDestroyed()) win.webContents.send('games-updated', view());
  } catch (e) { console.warn('arte:', e.message); }
}

app.whenReady().then(() => {
  raw = load();
  try { setupUserDir(); } catch (e) { console.warn('pasta de dados:', e.message); }
  win = new BrowserWindow({ fullscreen: true, backgroundColor: '#05060a', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true } });
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => { win.restore(); win.show(); win.focus(); });
  win.webContents.on('before-input-event', (e, i) => { if (i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  const novos = fresh();
  win.webContents.once('did-finish-load', () => { if (novos.length) win.webContents.send('new-games', novos.map(g => g.id)); art(); setTimeout(checkUpdate, 8000); });
});
app.on('second-instance', () => { if (win) { win.restore(); win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
