// Arte manual: arte-manual/<id>-fundo|capa|logo.(jpg|png|webp). Ganha de qualquer arte automatica.
const fs = require('fs'), path = require('path');
const DIR = path.join(process.env.LAUNCHER_DIR || path.join(__dirname, '..'), 'arte-manual');
const KINDS = { fundo: 'hero', capa: 'cover', logo: 'logo' };
function applyManual(games) {
  const DIR = path.join(process.env.LAUNCHER_DIR || path.join(__dirname, '..'), 'arte-manual');
  let files = []; try { files = fs.readdirSync(DIR); } catch { return games; }
  for (const f of files) {
    const m = f.match(/^(.+)-(fundo|capa|logo)\.(jpe?g|png|webp)$/i); if (!m) continue;
    const g = games.find(x => x.id === m[1]); if (!g) continue;
    g.art = g.art || {}; g.art[KINDS[m[2].toLowerCase()]] = path.join(DIR, f);
  }
  return games;
}
module.exports = { applyManual, DIR };
