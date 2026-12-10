// Scanner de jogos instalados (Steam + Epic). Sem dependencias.
// Uso: node scanner.js  -> imprime JSON. No Windows roda direto.
// Teste fora do Windows: PATH_MAP='{"C:\\\\Program Files (x86)\\\\Steam":"/x/steam"}' node scanner.js
const fs = require('fs'), path = require('path');
const MAP = process.env.PATH_MAP ? JSON.parse(process.env.PATH_MAP) : {};
const STEAM = process.env.STEAM_DIR || 'C:\\Program Files (x86)\\Steam';
const ART = process.env.ART_DIR || path.win32.join(STEAM, 'appcache', 'librarycache');
const EPIC = process.env.EPIC_DIR || 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests';
// Ferramentas da Steam que nao sao jogo
const SKIP = new Set(['228980', '1070560', '1391110', '1628350', '1493710', '2180100', '250820', '1812620']);

function real(p) { for (const k in MAP) if (p.toLowerCase().startsWith(k.toLowerCase())) return MAP[k] + p.slice(k.length).replace(/\\/g, '/'); return p; }
function read(p) { try { return fs.readFileSync(real(p), 'utf8'); } catch { return null; } }
function list(p) { try { return fs.readdirSync(real(p)); } catch { return []; } }

// Parser minimo de VDF/ACF (formato de chaves da Valve)
// Acha arte local da Steam: fundo (hero), capa (600x900) e logo
function findFile(dir, names, depth = 2) {
  for (const n of names) for (const f of list(dir)) {
    const p = path.win32.join(dir, f);
    if (f === n) return p;
    if (depth > 1 && !f.includes('.')) { const r = findFile(p, [n], depth - 1); if (r) return r; }
  }
  return null;
}
function art(appid) {
  const d = path.win32.join(ART, appid);
  return { hero: findFile(d, ['library_hero.jpg']), cover: findFile(d, ['library_600x900.jpg', 'library_capsule.jpg']),
    logo: findFile(d, ['logo.png']), header: findFile(d, ['header.jpg', 'library_header.jpg']) };
}

function vdf(txt) {
  const tok = /"((?:\\.|[^"\\])*)"|([{}])/g; const root = {}; const stack = [root]; let key = null, m;
  while ((m = tok.exec(txt))) {
    if (m[2] === '{') { const o = {}; stack[stack.length - 1][key] = o; stack.push(o); key = null; }
    else if (m[2] === '}') stack.pop();
    else { const s = m[1].replace(/\\\\/g, '\\'); if (key === null) key = s; else { stack[stack.length - 1][key] = s; key = null; } }
  }
  return root;
}

function steam() {
  const lf = read(path.win32.join(STEAM, 'steamapps', 'libraryfolders.vdf'));
  const libs = lf ? Object.values(vdf(lf).libraryfolders || {}).map(l => l.path) : [STEAM];
  const out = [];
  for (const lib of libs) {
    const dir = path.win32.join(lib, 'steamapps');
    for (const f of list(dir)) {
      if (!/^appmanifest_\d+\.acf$/.test(f)) continue;
      const a = (vdf(read(path.win32.join(dir, f)) || '').AppState) || {};
      if (!a.appid || SKIP.has(a.appid) || a.StateFlags !== '4') continue; // 4 = instalado completo
      out.push({ id: 'steam-' + a.appid, appid: a.appid, name: a.name, store: 'steam',
        dir: path.win32.join(dir, 'common', a.installdir || ''), sizeGB: +(Number(a.SizeOnDisk || 0) / 1e9).toFixed(1),
        lastPlayed: Number(a.LastPlayed || 0) * 1000, launch: 'steam://rungameid/' + a.appid, art: art(a.appid) });
    }
  }
  return out;
}

function epic() {
  const out = [];
  for (const f of list(EPIC)) {
    if (!f.endsWith('.item')) continue;
    try {
      const j = JSON.parse(read(path.win32.join(EPIC, f)));
      if (!(j.AppCategories || []).includes('games')) continue;
      out.push({ id: 'epic-' + j.AppName, name: j.DisplayName, store: 'epic', dir: j.InstallLocation,
        sizeGB: +(Number(j.InstallSize || 0) / 1e9).toFixed(1), lastPlayed: 0,
        launch: `com.epicgames.launcher://apps/${j.CatalogNamespace}%3A${j.CatalogItemId}%3A${j.AppName}?action=launch&silent=true` });
    } catch {}
  }
  return out;
}

function scan() { const o = require('./others.js'); return [...steam(), ...epic(), ...o.battlenet(), ...o.riot(), ...o.custom()].sort((a, b) => b.lastPlayed - a.lastPlayed || a.name.localeCompare(b.name)); }
module.exports = { scan, vdf, real };
if (require.main === module) console.log(JSON.stringify(scan(), null, 2));
