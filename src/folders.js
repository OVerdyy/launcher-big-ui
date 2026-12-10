// Pastas de jogos escolhidas pelo usuario: cada subpasta vira um jogo, com o .exe mais provavel.
const fs = require('fs'), path = require('path');
const JUNK = /(unins|uninst|crash|report|redist|vcredist|vc_redist|dxsetup|directx|setup|install|update|helper|prereq|easyanticheat|eac_|battleye|be_|cef|dotnet|launcherpatcher|unitycrash|notification|overlay|server|config|settings|benchmark|editor|7z|winrar)/i;
const SKIPDIR = /^(redist|_commonredist|directx|dotnet|vcredist|support|tools?|engine|binaries[\\/]thirdparty|__installer|_redist|prerequisites|mods?)$/i;

function exes(dir, depth, out = []) {
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isFile() && /\.exe$/i.test(e.name) && !JUNK.test(e.name)) { try { out.push({ p, size: fs.statSync(p).size, depth }); } catch {} }
    else if (e.isDirectory() && depth < 3 && !SKIPDIR.test(e.name)) exes(p, depth + 1, out);
  }
  return out;
}
const simp = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
function bestExe(dir) {
  const list = exes(dir, 0); if (!list.length) return null;
  const key = simp(path.basename(dir)).slice(0, 6);
  // nota: nome parecido com a pasta > mais raso > maior
  list.sort((a, b) => ((simp(path.basename(b.p)).startsWith(key) ? 1 : 0) - (simp(path.basename(a.p)).startsWith(key) ? 1 : 0)) || (a.depth - b.depth) || (b.size - a.size));
  return list[0].p;
}
function niceName(folder) {
  let n = folder;
  if (!/\s/.test(n)) n = n.replace(/-[A-Za-z0-9]+$/, '').replace(/[._]+/g, ' '); // "Jogo.Nome-Grupo" -> "Jogo Nome"
  return n.replace(/\s+/g, ' ').trim();
}
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function scanFolders(folders) {
  const out = [], seen = new Set();
  for (const root of folders || []) {
    let subs = []; try { subs = fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory()); } catch { continue; }
    for (const s of subs) {
      const dir = path.join(root, s.name), exe = bestExe(dir); if (!exe) continue;
      const id = 'dir-' + slug(s.name); if (seen.has(id)) continue; seen.add(id);
      out.push({ id, name: niceName(s.name), store: 'pc', dir, sizeGB: 0, lastPlayed: 0, exec: { path: exe, args: [] }, art: {} });
    }
  }
  return out;
}
module.exports = { scanFolders, bestExe, niceName };
