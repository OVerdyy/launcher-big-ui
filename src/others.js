// Jogos de fora da Steam: Battle.net, Riot e lista manual (games.custom.json).
const fs = require('fs'), path = require('path');
const real = p => require('./scanner.js').real(p);
const read = p => { try { return fs.readFileSync(real(p)); } catch { return null; } };
const list = p => { try { return fs.readdirSync(real(p)); } catch { return []; } };
const exists = p => { try { fs.accessSync(real(p)); return true; } catch { return false; } };
const PD = process.env.PROGRAMDATA_DIR || 'C:\\ProgramData';

// Battle.net: product.db (protobuf) tem o uid do jogo seguido da pasta de instalacao
const BNET = { fenris: ['Diablo IV', 'Fen'], prometheus: ['Overwatch 2', 'Pro'], wow: ['World of Warcraft', 'WoW'], hs_beta: ['Hearthstone', 'WTCG'],
  diablo3: ['Diablo III', 'D3'], osi: ['Diablo II: Resurrected', 'OSI'], s2: ['StarCraft II', 'S2'], heroes: ['Heroes of the Storm', 'Hero'], odin: ['Call of Duty: Warzone', 'ODIN'] };
function battlenet() {
  const buf = read(path.win32.join(PD, 'Battle.net', 'Agent', 'product.db')); if (!buf) return [];
  const strs = buf.toString('latin1').match(/[\x20-\x7e]{3,}/g) || [], out = [], seen = new Set();
  strs.forEach((s, k) => {
    const uid = s.trim(), info = BNET[uid];
    if (!info || seen.has(uid)) return;
    const dir = strs.slice(k + 1, k + 4).map(x => x.trim().replace(/^[^A-Za-z]*(?=[A-Z]:\/)/, '')).find(x => /^[A-Z]:\//.test(x));
    if (!dir || !exists(dir)) return;
    seen.add(uid);
    out.push({ id: 'bnet-' + uid, name: info[0], store: 'battlenet', dir, sizeGB: 0, lastPlayed: 0, launch: 'battlenet://' + info[1] });
  });
  return out;
}

// Riot: cada pasta em Metadata e um produto.patchline; so conta se tiver o .ok (instalado)
function riot() {
  const meta = path.win32.join(PD, 'Riot Games', 'Metadata'), out = [];
  const inst = JSON.parse((read(path.win32.join(PD, 'Riot Games', 'RiotClientInstalls.json')) || '{}').toString() || '{}');
  const client = inst.rc_live || inst.rc_default; if (!client) return [];
  for (const f of list(meta)) {
    const m = f.match(/^([a-z_]+)\.(live)$/); if (!m || !exists(path.win32.join(meta, f, f + '.ok'))) continue;
    const y = (read(path.win32.join(meta, f, f + '.product_settings.yaml')) || '').toString();
    const name = (y.match(/shortcut_name:\s*"(.+?)\.lnk"/) || [])[1] || m[1];
    const dir = (y.match(/product_install_full_path:\s*"(.+?)"/) || [])[1] || '';
    out.push({ id: 'riot-' + m[1], name, store: 'riot', dir, sizeGB: 0, lastPlayed: 0,
      exec: { path: client.replace(/\//g, '\\'), args: [`--launch-product=${m[1]}`, `--launch-patchline=${m[2]}`] } });
  }
  return out;
}

// Manual: games.custom.json na raiz do projeto -> [{ "name", "exe", "args"?, "hero"?, "cover"?, "logo"? }]
function custom() {
  const files = [path.join(process.env.LAUNCHER_DIR || path.join(__dirname, '..'), 'games.custom.json'), path.join(__dirname, '..', 'games.custom.json')];
  let arr = null;
  for (const f of files) { try { arr = JSON.parse(fs.readFileSync(f, 'utf8')); break; } catch {} }
  if (!Array.isArray(arr)) return [];
  return arr.filter(g => g.exe && exists(g.exe)).map(g => ({ id: 'exe-' + g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: g.name, store: 'pc',
    dir: path.win32.dirname(g.exe), sizeGB: 0, lastPlayed: 0, exec: { path: g.exe, args: g.args || [] },
    art: { hero: g.hero || null, cover: g.cover || null, logo: g.logo || null } }));
}

module.exports = { battlenet, riot, custom };
