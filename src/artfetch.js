// Busca na internet a arte de jogo sem capa/fundo/logo.
// 1) SteamGridDB, se existir o arquivo steamgriddb.key na raiz do projeto (pega tudo, ate LoL/TFT)
// 2) Loja da Steam (sem chave): acha o appid pelo nome e baixa do CDN da Steam
// Guarda as imagens em outDir e lembra o resultado em outDir/artcache.json (falha so tenta de novo depois de 7 dias).
const fs = require('fs'), path = require('path');
const UA = { 'User-Agent': 'Mozilla/5.0 LauncherBigPicture' };
const RETRY = 7 * 864e5;
let LOG = null;
const log = (...a) => { try { if (LOG) fs.appendFileSync(LOG, new Date().toISOString().slice(11, 19) + ' ' + a.join(' ') + '\n'); } catch {} };

const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[™®©]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
async function json(url, headers = {}) { log('GET', url.replace(/Bearer .*/, '')); const r = await fetch(url, { headers: { ...UA, ...headers } }); log(' ->', r.status); if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); }
async function save(url, file, headers = {}) {
  if (!url) return null;
  try {
    const r = await fetch(url, { headers: { ...UA, ...headers } });
    log('IMG', r.status, r.headers.get('content-type'), url);
    if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return null;
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); return file;
  } catch (e) { log('IMG erro', url, e.message); return null; }
}
async function first(urls, file) { for (const u of urls) { const f = await save(u, file); if (f) return f; } return null; }

function pick(items, name) {
  const n = norm(name);
  // so aceita nome igual, ou um comecando pelo outro (ex.: 'FFT - The Ivalice Chronicles'); nada de 'contem' pra nao pegar spin-off
  return items.find(i => norm(i.name) === n) || items.find(i => { const m = norm(i.name); return m.length > 3 && (m.startsWith(n) || n.startsWith(m)) && !/\b(demo|soundtrack|dlc)\b/.test(m); });
}

async function steamId(name) {
  const d = await json(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(name)}&l=english&cc=US`);
  const it = pick((d.items || []).filter(i => i.type === 'app'), name);
  log('busca', JSON.stringify(name), '->', (d.items || []).map(i => i.name + '#' + i.id).join(' | '), '=> escolhido', it ? it.id : 'nenhum');
  return it ? String(it.id) : null;
}
async function fromSteam(appid, base) {
  let det = {};
  try { det = ((await json(`https://store.steampowered.com/api/appdetails?appids=${appid}`))[appid] || {}).data || {}; } catch {}
  const cdn = `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/`;
  return {
    hero: await first([cdn + 'library_hero.jpg', det.background_raw, det.background], base + '-hero.jpg'),
    cover: await first([cdn + 'library_600x900_2x.jpg', cdn + 'library_600x900.jpg', det.header_image], base + '-cover.jpg'),
    logo: await first([cdn + 'logo.png'], base + '-logo.png'),
  };
}
async function fromGrid(name, key, base) {
  const H = { Authorization: 'Bearer ' + key }, api = 'https://www.steamgriddb.com/api/v2/';
  const s = await json(api + 'search/autocomplete/' + encodeURIComponent(name), H);
  const g = pick(s.data || [], name) || (s.data || [])[0]; if (!g) return {};
  const one = async (kind, q) => { try { return ((await json(`${api}${kind}/game/${g.id}${q}`, H)).data || [])[0]?.url; } catch { return null; } };
  return {
    hero: await save(await one('heroes', ''), base + '-hero.jpg'),
    cover: await save(await one('grids', '?dimensions=600x900'), base + '-cover.jpg'),
    logo: await save(await one('logos', ''), base + '-logo.png'),
  };
}

// games: [{id, name, appid?, art:{hero,cover,logo}}] -> completa g.art dos que faltam. Retorna quantos mudaram.
async function fillMissing(games, outDir, keyFile) {
  fs.mkdirSync(outDir, { recursive: true });
  LOG = path.join(outDir, 'art.log'); log('--- inicio,', games.length, 'jogos');
  const cfile = path.join(outDir, 'artcache.json');
  let cache = {}; try { cache = JSON.parse(fs.readFileSync(cfile, 'utf8')); } catch {}
  let key = null; try { key = fs.readFileSync(keyFile, 'utf8').trim() || null; } catch {}
  let changed = 0;
  for (const g of games) {
    g.art = g.art || {};
    const need = ['hero', 'cover', 'logo'].filter(k => !g.art[k]);
    if (!need.length) continue;
    const c = cache[g.id] || {};
    for (const k of need) if (c[k] && fs.existsSync(c[k])) { g.art[k] = c[k]; changed++; }
    const still = need.filter(k => !g.art[k]);
    if (!still.length) continue;
    if (c.t && Date.now() - c.t < RETRY) { log('pula (tentou faz pouco):', g.name); continue; }
    const base = path.join(outDir, g.id.replace(/[^a-z0-9-]/gi, '_'));
    let got = {};
    try { if (key) got = await fromGrid(g.name, key, base); } catch (e) { console.warn('steamgriddb:', g.name, e.message); }
    try {
      if (still.some(k => !got[k])) {
        const id = g.appid || (await steamId(g.name));
        if (id) { const st = await fromSteam(id, base); for (const k of still) got[k] = got[k] || st[k]; }
      }
    } catch (e) { console.warn('steam:', g.name, e.message); }
    const entry = { ...c, t: Date.now() }; let any = false;
    for (const k of still) if (got[k]) { g.art[k] = entry[k] = got[k]; any = true; }
    cache[g.id] = entry;
    if (any) changed++;
  }
  fs.writeFileSync(cfile, JSON.stringify(cache, null, 1));
  log('fim, mudaram', changed);
  return changed;
}

module.exports = { fillMissing, pick, norm, steamId };
