{
// Launcher Big UI - interface. Dados: window.launcher (Electron) ou window.GAMES (previa).
const L = window.launcher || null;
let ALL = L ? L.games() : (window.GAMES || []);
const OPT = L && L.opts ? L.opts() : { sounds: true, lite: false, hideWhilePlaying: true, version: 'prévia' };
const $ = id => document.getElementById(id);
const DAY = 864e5;
const STORE = { steam: 'Steam', epic: 'Epic', battlenet: 'Battle.net', riot: 'Riot', pc: 'PC' };
const TINT = { steam: ['#2a4d8f', '#0a1222'], epic: ['#444', '#0c0c0c'], battlenet: ['#1f5fbf', '#050d1f'], riot: ['#c8282d', '#1a0507'], pc: ['#6b4fd8', '#110b26'] };
const tint = g => TINT[g.store] || TINT.pc;
const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
let tab = 'todos', list = [], i = 0, layer = 0, kb = 0, query = '';
document.body.classList.toggle('lite', !!OPT.lite);

// ---------- Sons (gerados na hora, sem arquivo) ----------
let AC = null;
function sfx(kind) {
  if (!OPT.sounds) return;
  try {
    AC = AC || new AudioContext();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    const f = { move: [660, .035, .05], open: [520, .06, .12], play: [440, .08, .28], back: [380, .05, .09] }[kind] || [600, .04, .06];
    o.type = 'sine'; o.frequency.setValueAtTime(f[0], t);
    if (kind === 'play') o.frequency.exponentialRampToValueAtTime(880, t + .2);
    g.gain.setValueAtTime(f[1], t); g.gain.exponentialRampToValueAtTime(.0001, t + f[2]);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + f[2] + .02);
  } catch {}
}

// ---------- Lista ----------
function tabs() {
  const t = [['todos', 'Todos'], ['favoritos', '★ Favoritos'], ['recentes', 'Continuar jogando']];
  for (const k of ['steam', 'epic', 'battlenet', 'riot', 'pc']) if (ALL.some(g => g.store === k)) t.push([k, STORE[k]]);
  return t;
}
function filt() {
  let l;
  if (tab === 'favoritos') l = ALL.filter(g => g.fav);
  else if (tab === 'recentes') l = ALL.filter(g => g.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 5);
  else l = (tab === 'todos' ? ALL : ALL.filter(g => g.store === tab));
  if (tab !== 'recentes') l = [...l.filter(g => g.fav), ...l.filter(g => !g.fav)];
  if (query) { const q = norm(query); l = l.filter(g => norm(g.name).includes(q)); }
  return l;
}
function ago(t) {
  if (!t) return 'Nunca jogado';
  const d = Math.floor((Date.now() - t) / DAY);
  return d <= 0 ? 'Jogado hoje' : d === 1 ? 'Jogado ontem' : `Jogado há ${d} dias`;
}
function drawTabs() {
  $('tabs').innerHTML = '';
  for (const [k, n] of tabs()) {
    const b = document.createElement('button'); b.className = 'tab' + (k === tab ? ' on' : ''); b.textContent = n;
    b.onclick = () => setTab(k); $('tabs').appendChild(b);
  }
}
function drawRow() {
  const row = $('row'); row.innerHTML = '';
  list.forEach((g, k) => {
    const c = document.createElement('div'); c.className = 'card';
    if (g.cover) { c.style.backgroundImage = `url("${g.cover}")`; c.classList.add('has'); }
    else c.style.background = `linear-gradient(160deg,${tint(g)[0]},${tint(g)[1]})`;
    const s = document.createElement('span'); s.textContent = g.name; c.appendChild(s);
    if (g.fav) { const f = document.createElement('b'); f.className = 'star'; f.textContent = '★'; c.appendChild(f); }
    c.onclick = () => { if (k === i) play(); else { i = k; show(); sfx('move'); } };
    row.appendChild(c);
  });
  $('count').textContent = `${list.length} ${list.length === 1 ? 'jogo' : 'jogos'}`;
  $('empty').hidden = list.length > 0;
  $('empty').textContent = query ? `Nenhum jogo com "${query}"` : tab === 'favoritos' ? 'Nenhum favorito ainda. Abre os Detalhes de um jogo e marca a estrela.' : 'Nada por aqui ainda.';
  $('info').style.visibility = list.length ? '' : 'hidden';
}
function setTab(k) { tab = k; list = filt(); i = 0; drawTabs(); drawRow(); show(true); }
function refilter(keepId) {
  list = filt(); i = Math.max(0, keepId ? list.findIndex(g => g.id === keepId) : 0); drawRow(); show(true);
}
function show() {
  const g = list[i]; if (!g) return;
  const cards = [...$('row').children];
  cards.forEach((c, k) => c.classList.toggle('on', k === i));
  const first = cards[0], cur = cards[i];
  if (first && cur) { const x = Math.max(0, cur.offsetLeft - first.offsetLeft - (cards[1] ? (cards[1].offsetLeft - first.offsetLeft) * 1.5 : 0)); $('row').style.transform = `translateX(${-x}px)`; }
  // fundo: duas camadas pro fade, cada jogo com um movimento diferente
  const next = $('l' + (1 - layer)), prev = $('l' + layer);
  next.className = 'layer kb' + (kb = (kb + 1) % 3);
  next.style.backgroundImage = g.hero ? `url("${g.hero}")` : `radial-gradient(circle at 70% 40%,${tint(g)[0]},${tint(g)[1]} 72%)`;
  void next.offsetWidth; next.classList.add('on'); prev.classList.remove('on'); layer = 1 - layer;
  const logo = $('logo'), title = $('title');
  if (g.logo) { logo.src = g.logo; logo.alt = g.name; logo.style.display = ''; title.style.display = 'none'; }
  else { logo.style.display = 'none'; title.textContent = g.name; title.style.display = 'block'; }
  $('meta').innerHTML = '';
  for (const t of [g.fav ? '★ Favorito' : '', STORE[g.store] || g.store, ago(g.lastPlayed), g.sizeGB ? g.sizeGB.toLocaleString('pt-BR') + ' GB' : '']) {
    if (!t) continue; const s = document.createElement('span'); s.className = 'chip' + (t[0] === '★' ? ' fav' : ''); s.textContent = t; $('meta').appendChild(s);
  }
}
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 2400); }
function play(g) {
  g = g || list[i]; if (!g) return; sfx('play');
  if (L) { L.play(g.id); toast('Abrindo ' + g.name + '…'); }
  else toast('Prévia: no app de verdade isso abre ' + g.name);
}
function move(d) { const n = Math.min(list.length - 1, Math.max(0, i + d)); if (n !== i) { i = n; show(); sfx('move'); } }
function cycleTab(d) { const t = tabs(), k = t.findIndex(x => x[0] === tab); setTab(t[(k + d + t.length) % t.length][0]); sfx('move'); }

// ---------- Busca (comecou a digitar, filtra) ----------
function setQuery(q) {
  const cur = list[i] && list[i].id; query = q;
  $('search').hidden = !query; $('searchQ').textContent = query;
  refilter(cur);
}

// ---------- Detalhes ----------
const D = $('det'); let dg = null, shots = [], shot = 0;
function detOpen() { return !D.hidden; }
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(txt, cls, fn) { const b = el('button', cls, txt); b.onclick = fn; return b; }
async function openDetails() {
  const g = list[i]; if (!g) return; dg = g; sfx('open');
  D.hidden = false; $('dTitle').textContent = g.name; $('dMeta').innerHTML = ''; $('dDesc').textContent = 'Carregando…';
  $('dShot').style.backgroundImage = g.hero ? `url("${g.hero}")` : ''; $('dDots').innerHTML = '';
  drawDetButtons(g); D.querySelector('#dBtns button').focus();
  let d = null;
  if (L && L.details) { try { d = await L.details(g.id); } catch {} }
  else d = { desc: 'Na prévia a descrição não carrega. No app, ela vem da loja da Steam junto com gênero, desenvolvedora, ano e fotos.', genres: ['Exemplo'], shots: [g.hero].filter(Boolean), playtime: null, dir: '' };
  if (dg !== g) return;
  d = d || {};
  $('dDesc').textContent = d.desc || 'Sem descrição disponível pra esse jogo.';
  const chips = [STORE[g.store], ...(d.genres || []), d.dev, d.year, d.playtime != null ? fmtTime(d.playtime) : '', g.sizeGB ? g.sizeGB.toLocaleString('pt-BR') + ' GB' : '', ago(g.lastPlayed)];
  for (const t of chips) if (t) $('dMeta').append(el('span', 'chip', t));
  $('dDir').textContent = d.dir || '';
  shots = (d.shots && d.shots.length ? d.shots : [g.hero]).filter(Boolean); shot = 0; drawShot();
}
function fmtTime(m) { if (m < 60) return `${m} min jogados`; const h = Math.round(m / 6) / 10; return `${h.toLocaleString('pt-BR')} h jogadas`; }
function drawShot() {
  $('dShot').style.backgroundImage = shots[shot] ? `url("${shots[shot]}")` : '';
  $('dDots').innerHTML = ''; shots.forEach((_, k) => $('dDots').append(el('i', k === shot ? 'on' : '')));
}
function drawDetButtons(g) {
  const B = $('dBtns'); B.innerHTML = '';
  const need = f => L ? f() : toast('Isso só funciona no app (.exe)');
  B.append(btn('▶ Jogar', 'db p', () => { closeDetails(); play(g); }));
  B.append(btn(g.fav ? '★ Favorito' : '☆ Favoritar', 'db' + (g.fav ? ' on' : ''), () => need(async () => { await L.toggleFav(g.id); })));
  B.append(btn('Abrir pasta', 'db', () => need(() => L.openFolder(g.id))));
  B.append(btn('Trocar capa', 'db', () => need(() => L.setArt(g.id, 'capa'))));
  B.append(btn('Trocar fundo', 'db', () => need(() => L.setArt(g.id, 'fundo'))));
  if (g.store === 'steam') {
    B.append(btn('Verificar arquivos', 'db', () => need(() => { L.steamAction(g.id, 'validate'); toast('A Steam vai verificar os arquivos'); })));
    B.append(btn('Desinstalar', 'db', () => need(() => { L.steamAction(g.id, 'uninstall'); toast('A Steam vai pedir confirmação'); })));
  }
  B.append(btn('Esconder', 'db', () => need(async () => { await L.setHidden(g.id, true); closeDetails(); toast(g.name + ' escondido (dá pra mostrar de novo no menu)'); })));
}
function closeDetails() { D.hidden = true; dg = null; sfx('back'); }
function detKey(k) {
  const bs = [...D.querySelectorAll('#dBtns button')], c = bs.indexOf(document.activeElement);
  if (k === 'Escape' || k === 'Backspace' || k === 'ArrowDown') { closeDetails(); return true; }
  if (k === 'ArrowRight' || k === 'ArrowLeft') { const n = bs[Math.min(bs.length - 1, Math.max(0, (c < 0 ? 0 : c) + (k === 'ArrowRight' ? 1 : -1)))]; if (n) { n.focus(); sfx('move'); } return true; }
  if (k === 'Enter') { if (bs[c]) bs[c].click(); return true; }
  if (k === 'PageDown' || k === ']') { shot = (shot + 1) % Math.max(1, shots.length); drawShot(); return true; }
  if (k === 'PageUp' || k === '[') { shot = (shot - 1 + shots.length) % Math.max(1, shots.length); drawShot(); return true; }
  return false;
}
$('det').addEventListener('click', e => { if (e.target === D) closeDetails(); });
$('dClose').onclick = closeDetails;
$('dPrev').onclick = () => detKey('PageUp'); $('dNext').onclick = () => detKey('PageDown');

// ---------- Teclado ----------
addEventListener('keydown', e => {
  if (menuOpen()) { menuKey(e.key) && e.preventDefault(); return; }
  if (detOpen()) { detKey(e.key) && e.preventDefault(); return; }
  const k = e.key;
  if (k === 'F1') openMenu();
  else if (k === 'Enter' && newsOpen()) goNews();
  else if (k === 'ArrowRight') move(1);
  else if (k === 'ArrowLeft') move(-1);
  else if (k === 'ArrowUp') openDetails();
  else if (k === 'Enter') play();
  else if (k === 'Tab') cycleTab(e.shiftKey ? -1 : 1);
  else if (k === 'Escape') { if (newsOpen()) hideNews(); else if (query) setQuery(''); }
  else if (k === 'Backspace') { if (query) setQuery(query.slice(0, -1)); }
  else if (k.length === 1 && /[\p{L}\p{N} :'.-]/u.test(k) && !e.ctrlKey && !e.altKey && !(k === ' ' && !query)) setQuery(query + k);
  else return;
  e.preventDefault();
});
$('play').onclick = () => play();
$('det-btn').onclick = openDetails;

// ---------- Controle ----------
let held = {}, lastMove = 0;
function pad() {
  const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
  if (gp) {
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, now = performance.now();
    const dir = gp.buttons[12]?.pressed || ay < -.5 ? 'ArrowUp' : gp.buttons[13]?.pressed || ay > .5 ? 'ArrowDown' : gp.buttons[14]?.pressed || ax < -.5 ? 'ArrowLeft' : gp.buttons[15]?.pressed || ax > .5 ? 'ArrowRight' : null;
    const edge = (b, f) => { const p = gp.buttons[b]?.pressed; if (p && !held[b]) f(); held[b] = p; };
    if (menuOpen()) {
      if (dir && now - lastMove > 180) { menuKey(dir); lastMove = now; }
      edge(0, () => menuKey('Enter')); edge(1, () => menuKey('Escape')); edge(9, closeMenu);
    } else if (detOpen()) {
      if (dir && now - lastMove > 180) { detKey(dir === 'ArrowUp' ? '' : dir); lastMove = now; }
      edge(0, () => detKey('Enter')); edge(1, closeDetails); edge(3, closeDetails); edge(4, () => detKey('PageUp')); edge(5, () => detKey('PageDown'));
    } else {
      if ((dir === 'ArrowLeft' || dir === 'ArrowRight') && now - lastMove > 180) { move(dir === 'ArrowRight' ? 1 : -1); lastMove = now; }
      if (dir === 'ArrowUp' && now - lastMove > 300) { openDetails(); lastMove = now; }
      edge(0, () => newsOpen() ? goNews() : play()); edge(1, () => { if (query) setQuery(''); else if (newsOpen()) hideNews(); });
      edge(3, openDetails); edge(4, () => cycleTab(-1)); edge(5, () => cycleTab(1)); edge(9, openMenu);
    }
  }
  requestAnimationFrame(pad);
}
requestAnimationFrame(pad);

// ---------- Relogio e data ----------
const TZ = L && L.tz ? L.tz() : null;
const tick = () => {
  const d = TZ === null ? new Date() : new Date(Date.now() + TZ * 60000), zone = TZ === null ? undefined : 'UTC';
  $('clock').textContent = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: zone });
  const dt = d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: zone });
  $('date').textContent = dt.charAt(0).toUpperCase() + dt.slice(1);
};
tick(); setInterval(tick, 10000);
const preload = () => { if (!OPT.lite) for (const g of ALL) if (g.hero) new Image().src = g.hero; };
preload();

// ---------- Menu de opcoes ----------
const M = $('menu'), MB = $('mbody');
let sec = 'pastas';
function menuOpen() { return !M.hidden; }
function openMenu() { M.hidden = false; showSec(sec); focusNav(); sfx('open'); }
function closeMenu() { M.hidden = true; sfx('back'); }
function navItems() { return [...document.querySelectorAll('#mnav .mi')]; }
function bodyItems() { return [...MB.querySelectorAll('button')]; }
function focusNav() { const n = navItems(); (n.find(b => b.dataset.sec === sec) || n[0]).focus(); }
function noApp() { toast('Isso só funciona no app (.exe)'); }
function novos(r) { if (Array.isArray(r)) toast(r.length ? `${r.length} ${r.length === 1 ? 'jogo novo' : 'jogos novos'}: ${r.slice(0, 3).join(', ')}` : 'Nenhum jogo novo'); }
async function act(fn, after) { if (!L) return noApp(); const r = await fn(); if (after) after(r); showSec(sec, true); }
function toggleRow(label, on, fn) { const r = el('div', 'mrow'); r.append(el('span', '', label), btn(on ? 'Ligado' : 'Desligado', on ? 'on' : '', fn)); return r; }

function showSec(name, keepFocus) {
  sec = name; navItems().forEach(b => b.classList.toggle('cur', b.dataset.sec === name));
  const c = L ? L.cfg() : { folders: [], hidden: [], startup: false, all: ALL.map(g => ({ id: g.id, name: g.name, store: g.store })) };
  MB.innerHTML = '';
  if (name === 'pastas') {
    MB.append(el('h2', '', 'Pastas de jogos'), el('p', 'd', 'Cada subpasta vira um jogo. Ele acha o .exe principal sozinho e procura de novo sempre que o launcher abre.'));
    if (!c.folders.length) MB.append(el('div', 'empty', 'Nenhuma pasta adicionada ainda.'));
    for (const f of c.folders) { const r = el('div', 'mrow'); r.append(el('span', '', f), btn('Remover', '', () => act(() => L.removeFolder(f)))); MB.append(r); }
    const bar = el('div'); bar.style.marginTop = '14px';
    bar.append(btn('+ Adicionar pasta', 'mb p', () => act(() => L.pickFolder(), novos)), btn('+ Adicionar .exe', 'mb', () => act(() => L.pickExe(), novos)), btn('Procurar agora', 'mb', () => act(() => L.rescan(), novos)));
    MB.append(bar);
  } else if (name === 'escondidos') {
    MB.append(el('h2', '', 'Jogos escondidos'), el('p', 'd', 'Esconda o que não é jogo ou que tu não quer ver no carrossel.'));
    for (const g of [...c.all].sort((a, b) => a.name.localeCompare(b.name))) {
      const hid = c.hidden.includes(g.id), r = el('div', 'mrow');
      r.append(el('span', '', g.name), btn(hid ? 'Escondido' : 'Visível', hid ? '' : 'on', () => act(() => L.setHidden(g.id, !hid))));
      MB.append(r);
    }
  } else if (name === 'sistema') {
    MB.append(el('h2', '', 'Sistema'), el('p', 'd', 'Opções do launcher neste PC.'));
    MB.append(toggleRow('Iniciar junto com o Windows', c.startup, () => act(() => L.setStartup(!c.startup))));
    MB.append(toggleRow('Esconder enquanto jogo e voltar quando fechar', OPT.hideWhilePlaying, () => act(async () => { OPT.hideWhilePlaying = await L.setOpt('hideWhilePlaying', !OPT.hideWhilePlaying); })));
    MB.append(toggleRow('Sons de navegação', OPT.sounds, () => { if (!L) { OPT.sounds = !OPT.sounds; showSec(sec, true); return; } act(async () => { OPT.sounds = await L.setOpt('sounds', !OPT.sounds); }); }));
    MB.append(toggleRow('Modo leve (sem animação, pra PC fraco ou jogo pesado aberto)', OPT.lite, () => { const v = !OPT.lite; OPT.lite = v; document.body.classList.toggle('lite', v); if (L) L.setOpt('lite', v); showSec(sec, true); }));
    MB.append(el('p', 'd', `Versão ${OPT.version} · Configurações e artes ficam em Documentos\\Launcher Big UI.`));
  } else if (name === 'sair') {
    MB.append(el('h2', '', 'Sair do launcher'), el('p', 'd', 'Fecha o Launcher Big UI. Teus jogos e configurações continuam salvos.'));
    MB.append(btn('Fechar o launcher', 'mb p', () => L ? L.quit() : noApp()));
  }
  if (keepFocus) { const b = bodyItems(); (b[0] || navItems()[0]).focus(); }
}
navItems().forEach(b => { b.onclick = () => { showSec(b.dataset.sec); const x = bodyItems()[0]; if (x) x.focus(); }; b.onfocus = () => showSec(b.dataset.sec); });
$('optBtn').onclick = openMenu;
M.addEventListener('click', e => { if (e.target === M) closeMenu(); });
function menuKey(k) {
  const nav = navItems(), body = bodyItems(), cur = document.activeElement;
  const inNav = nav.includes(cur), l = inNav ? nav : body, x = l.indexOf(cur);
  if (k === 'Escape' || k === 'F1') { if (inNav || x < 0) closeMenu(); else focusNav(); return true; }
  if (k === 'ArrowDown' || k === 'ArrowUp') { const n = l[Math.min(l.length - 1, Math.max(0, (x < 0 ? 0 : x) + (k === 'ArrowDown' ? 1 : -1)))]; if (n) { n.focus(); sfx('move'); } return true; }
  if (k === 'ArrowRight') { if (inNav && body[0]) body[0].focus(); else if (!inNav && body[x + 1]) body[x + 1].focus(); return true; }
  if (k === 'ArrowLeft') { if (!inNav) { if (x > 0 && body[x - 1].parentElement === cur.parentElement) body[x - 1].focus(); else focusNav(); } return true; }
  if (k === 'Enter') { if (cur && cur.click) cur.click(); return true; }
  return false;
}

// ---------- Avisos (jogo novo / versao nova) ----------
let news = null;
function showNews(n) {
  news = n; $('newsT').textContent = n.title; $('newsS').textContent = n.sub;
  $('newsCover').style.backgroundImage = n.cover ? `url("${n.cover}")` : ''; $('newsCover').classList.toggle('upd', !n.cover);
  $('news').hidden = false; clearTimeout(showNews.h); showNews.h = setTimeout(hideNews, 7000); sfx('open');
}
function hideNews() { $('news').hidden = true; news = null; }
function newsOpen() { return !$('news').hidden && news; }
function goNews() {
  const n = news; hideNews(); if (!n) return;
  if (n.url) { if (L) L.openUrl(n.url); return; }
  if (tab !== 'todos' || query) { query = ''; $('search').hidden = true; setTab('todos'); }
  const k = list.findIndex(g => g.id === n.id); if (k >= 0) { i = k; show(); }
}
function newGames(ids) {
  const gs = ids.map(id => ALL.find(g => g.id === id)).filter(Boolean); if (!gs.length) return;
  showNews({ id: gs[0].id, cover: gs[0].cover, title: gs.length === 1 ? '1 jogo novo encontrado' : `${gs.length} jogos novos encontrados`,
    sub: gs.slice(0, 3).map(g => g.name).join(' · ') + (gs.length > 3 ? ` · +${gs.length - 3}` : '') + ' — A ou Enter abre' });
}
$('news').onclick = goNews;
if (L && L.onNew) L.onNew(ids => setTimeout(() => newGames(ids), 900));
if (L && L.onAppUpdate) L.onAppUpdate(u => showNews({ url: u.url, title: `Versão ${u.version} disponível`, sub: 'A ou Enter abre a página pra baixar' }));
if (L && L.onBack) L.onBack(() => { toast('Bem-vindo de volta'); refilter(list[i] && list[i].id); });
if (!L) setTimeout(() => newGames(ALL.filter(g => g.store === 'pc' || g.store === 'riot').slice(0, 2).map(g => g.id)), 1500);

// ---------- Inicio ----------
list = filt(); drawTabs(); drawRow(); show();
addEventListener('resize', () => show());
if (L && L.onUpdate) L.onUpdate(games => {
  const cur = list[i] && list[i].id; ALL = games; refilter(cur); drawTabs(); preload();
  if (menuOpen()) showSec(sec);
  if (detOpen() && dg) { const g = ALL.find(x => x.id === dg.id); if (g) { dg = g; drawDetButtons(g); } }
});
}
