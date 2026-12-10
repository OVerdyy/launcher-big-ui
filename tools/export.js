// Roda o scanner, copia as artes pra ui/art e gera ui/games.js. Uso: node tools/export.js
const fs = require('fs'), path = require('path');
const { scan, real } = require('../src/scanner.js');
const UI = path.join(__dirname, '..', 'ui'), OUT = path.join(UI, 'art');
fs.mkdirSync(OUT, { recursive: true });
const { applyManual } = require('../src/manual.js');
const games = applyManual(scan()).map(g => {
  const o = { id: g.id, name: g.name, store: g.store, sizeGB: g.sizeGB, lastPlayed: g.lastPlayed, launch: g.launch };
  for (const k of ['hero', 'cover', 'logo']) {
    const src = g.art && g.art[k]; if (!src) continue;
    const name = `${g.appid || g.id}-${k}${path.extname(src)}`;
    const dest = path.join(OUT, name);
    try { if (!fs.existsSync(dest)) fs.copyFileSync(real(src), dest); o[k] = 'art/' + name; } catch (e) { console.warn('arte falhou:', name, e.code); }
  }
  return o;
});
fs.writeFileSync(path.join(UI, 'games.js'), 'window.GAMES = ' + JSON.stringify(games, null, 1) + ';\n');
console.log(games.length + ' jogos exportados; artes em ui/art');
