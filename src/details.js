// Detalhes do jogo: descricao, genero, dev, ano e fotos (loja da Steam) + tempo jogado (config local da Steam).
const fs = require('fs'), path = require('path');
const { vdf, real } = require('./scanner.js');
const { steamId } = require('./artfetch.js');
const STEAM = process.env.STEAM_DIR || 'C:\\Program Files (x86)\\Steam';
const WEEK = 7 * 864e5;
const clean = s => (s || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

// Minutos jogados por appid, somando todos os usuarios da Steam no PC
let ptCache = null;
function playtimes() {
  if (ptCache) return ptCache;
  ptCache = {};
  const ud = path.win32.join(STEAM, 'userdata');
  let users = []; try { users = fs.readdirSync(real(ud)); } catch { return ptCache; }
  for (const u of users) {
    let txt; try { txt = fs.readFileSync(real(path.win32.join(ud, u, 'config', 'localconfig.vdf')), 'utf8'); } catch { continue; }
    const find = (o, k) => o && Object.keys(o).find(x => x.toLowerCase() === k);
    let o = vdf(txt);
    for (const k of ['userlocalconfigstore', 'software', 'valve', 'steam', 'apps']) { const key = find(o, k); o = key ? o[key] : null; if (!o) break; }
    if (!o) continue;
    for (const id in o) { const pk = find(o[id], 'playtime'); if (pk) ptCache[id] = (ptCache[id] || 0) + Number(o[id][pk] || 0); }
  }
  return ptCache;
}

async function getDetails(g, cacheDir) {
  const out = { id: g.id, name: g.name, store: g.store, dir: g.dir || (g.exec && path.dirname(g.exec.path)) || '', sizeGB: g.sizeGB || 0, appid: g.appid || null, playtime: null, steam: !!g.appid };
  if (g.appid) { const m = playtimes()[g.appid]; if (m != null) out.playtime = m; }
  let appid = g.appid;
  const cf = path.join(cacheDir, 'details-' + g.id.replace(/[^a-z0-9-]/gi, '_') + '.json');
  try { const c = JSON.parse(fs.readFileSync(cf, 'utf8')); if (Date.now() - c.t < WEEK) return { ...out, ...c.info }; } catch {}
  let info = {};
  try {
    if (!appid) appid = await steamId(g.name);
    if (appid) {
      const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=brazilian`, { headers: { 'User-Agent': 'Mozilla/5.0 LauncherBigUI' } });
      const d = ((await r.json())[appid] || {}).data || {};
      info = {
        desc: clean(d.short_description), genres: (d.genres || []).map(x => x.description).slice(0, 3),
        dev: (d.developers || [])[0] || '', year: ((d.release_date || {}).date || '').match(/\d{4}/)?.[0] || '',
        shots: (d.screenshots || []).slice(0, 6).map(x => x.path_full),
      };
    }
  } catch (e) { info.err = e.message; }
  try { fs.mkdirSync(cacheDir, { recursive: true }); if (!info.err) fs.writeFileSync(cf, JSON.stringify({ t: Date.now(), info })); } catch {}
  return { ...out, ...info };
}
module.exports = { getDetails, playtimes };
