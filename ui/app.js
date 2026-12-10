{
// Dados: window.GAMES (games.js, gerado pelo scanner). No Electron vem do preload (window.launcher).
let ALL = (window.launcher && window.launcher.games) ? window.launcher.games() : (window.GAMES || []);
const TABS = [['todos','Todos'],['recentes','Recentes'],['steam','Steam'],['epic','Epic'],['battlenet','Battle.net'],['riot','Riot'],['pc','PC']].filter(([k]) => k==='todos'||k==='recentes'||ALL.some(g=>g.store===k));
let tab = 'todos', list = ALL, i = 0, layer = 0, kb = 0;
const $ = id => document.getElementById(id);
const DAY = 864e5;
const TINT = { steam: ['#2a4d8f', '#0a1222'], epic: ['#444', '#0c0c0c'], battlenet: ['#1f5fbf', '#050d1f'], riot: ['#c8282d', '#1a0507'], pc: ['#6b4fd8', '#110b26'] };
const tint = g => TINT[g.store] || TINT.pc;

function filt() {
  if (tab === 'todos') return ALL;
  if (tab === 'recentes') return [...ALL].filter(g => g.lastPlayed).sort((a,b)=>b.lastPlayed-a.lastPlayed).slice(0,8);
  return ALL.filter(g => g.store === tab);
}
function ago(t) {
  if (!t) return 'Nunca jogado';
  const d = Math.floor((Date.now() - t) / DAY);
  return d <= 0 ? 'Jogado hoje' : d === 1 ? 'Jogado ontem' : `Jogado há ${d} dias`;
}
function drawTabs() {
  $('tabs').innerHTML = '';
  for (const [k, n] of TABS) {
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
    c.onclick = () => { if (k === i) play(); else { i = k; show(); } };
    row.appendChild(c);
  });
  $('count').textContent = `${list.length} ${list.length === 1 ? 'jogo' : 'jogos'}`;
}
function setTab(k) { tab = k; list = filt(); i = 0; drawTabs(); drawRow(); show(true); }
function show(force) {
  const g = list[i]; if (!g) return;
  const cards = [...$('row').children];
  cards.forEach((c, k) => c.classList.toggle('on', k === i));
  const first = cards[0], cur = cards[i];
  if (first && cur) { const x = Math.max(0, cur.offsetLeft - first.offsetLeft - (cards[1] ? (cards[1].offsetLeft - first.offsetLeft) * 1.5 : 0)); $('row').style.transform = `translateX(${-x}px)`; }
  // fundo: alterna camadas pra fazer o fade, cada jogo com um movimento diferente
  const next = $('l' + (1 - layer)), prev = $('l' + layer);
  next.className = 'layer kb' + (kb = (kb + 1) % 3);
  next.style.backgroundImage = g.hero ? `url("${g.hero}")` : `radial-gradient(circle at 70% 40%,${tint(g)[0]},${tint(g)[1]} 72%)`;
  void next.offsetWidth; next.classList.add('on'); prev.classList.remove('on'); layer = 1 - layer;
  // logo ou nome
  const logo = $('logo'), title = $('title');
  if (g.logo) { logo.src = g.logo; logo.alt = g.name; logo.style.display = ''; title.style.display = 'none'; }
  else { logo.style.display = 'none'; title.textContent = g.name; title.style.display = 'block'; }
  $('meta').innerHTML = '';
  for (const t of [({steam:'Steam',epic:'Epic',battlenet:'Battle.net',riot:'Riot',pc:'PC'})[g.store] || g.store, ago(g.lastPlayed), g.sizeGB ? g.sizeGB.toLocaleString('pt-BR') + ' GB' : '']) {
    if (!t) continue; const s = document.createElement('span'); s.className = 'chip'; s.textContent = t; $('meta').appendChild(s);
  }
}
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 2200); }
function play() {
  const g = list[i]; if (!g) return;
  if (window.launcher && window.launcher.play) { window.launcher.play(g.id); toast('Abrindo ' + g.name + '…'); }
  else toast('Prévia: no app de verdade isso abre ' + g.name);
}
function move(d) { const n = Math.min(list.length - 1, Math.max(0, i + d)); if (n !== i) { i = n; show(); } }
function cycleTab(d) { const k = TABS.findIndex(t => t[0] === tab); setTab(TABS[(k + d + TABS.length) % TABS.length][0]); }

addEventListener('keydown', e => {
  if (menuOpen()) { menuKey(e.key) && e.preventDefault(); return; }
  if (e.key === 'm' || e.key === 'M') { openMenu(); e.preventDefault(); return; }
  if (e.key === 'Enter' && newsOpen()) { goNews(); e.preventDefault(); return; }
  if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1);
  else if (e.key === 'Enter') play(); else if (e.key === 'e' || e.key === 'E') cycleTab(1); else if (e.key === 'q' || e.key === 'Q') cycleTab(-1);
  else if (e.key === 'Escape' && window.launcher) window.launcher.quit();
  else return; e.preventDefault();
});
$('play').onclick = play;
$('det').onclick = () => toast('Detalhes: em breve');

// Controle (Gamepad API): direcional/analógico, A joga, LB/RB troca filtro
let held = {}, lastMove = 0;
function pad() {
  const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
  if (gp && menuOpen()) {
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, now = performance.now();
    const dir = gp.buttons[12]?.pressed || ay < -.5 ? 'ArrowUp' : gp.buttons[13]?.pressed || ay > .5 ? 'ArrowDown' : gp.buttons[14]?.pressed || ax < -.5 ? 'ArrowLeft' : gp.buttons[15]?.pressed || ax > .5 ? 'ArrowRight' : null;
    if (dir && now - lastMove > 180) { menuKey(dir); lastMove = now; }
    const edge = (b, f) => { const p = gp.buttons[b]?.pressed; if (p && !held[b]) f(); held[b] = p; };
    edge(0, () => menuKey('Enter')); edge(1, () => menuKey('Escape')); edge(9, closeMenu);
  } else if (gp) {
    const ax = gp.axes[0] || 0, now = performance.now();
    const R = gp.buttons[15]?.pressed || ax > .5, L = gp.buttons[14]?.pressed || ax < -.5;
    if ((R || L) && now - lastMove > 180) { move(R ? 1 : -1); lastMove = now; }
    const edge = (b, f) => { const p = gp.buttons[b]?.pressed; if (p && !held[b]) f(); held[b] = p; };
    edge(0, () => newsOpen() ? goNews() : play()); edge(4, () => cycleTab(-1)); edge(5, () => cycleTab(1)); edge(9, openMenu);
  }
  requestAnimationFrame(pad);
}
requestAnimationFrame(pad);

const TZ = window.launcher && window.launcher.tz ? window.launcher.tz() : null;
const tick = () => {
  // com o fuso do Windows (TZ) usa UTC deslocado; sem ele (previa), usa o relogio local
  const d = TZ === null ? new Date() : new Date(Date.now() + TZ * 60000), zone = TZ === null ? undefined : 'UTC';
  $('clock').textContent = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: zone });
  const dt = d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: zone });
  $('date').textContent = dt.charAt(0).toUpperCase() + dt.slice(1);
};
tick(); setInterval(tick, 10000);
for (const g of ALL) if (g.hero) new Image().src = g.hero; // pré-carrega os fundos

// ---------- Menu de opcoes ----------
const L = window.launcher || null, M = $('menu'), MB = $('mbody');
let sec = 'pastas';
function menuOpen() { return !M.hidden; }
function openMenu() { M.hidden = false; showSec(sec); focusNav(); }
function closeMenu() { M.hidden = true; }
function navItems() { return [...document.querySelectorAll('#mnav .mi')]; }
function bodyItems() { return [...MB.querySelectorAll('button')]; }
function focusNav() { const n = navItems(); (n.find(b => b.dataset.sec === sec) || n[0]).focus(); }
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(txt, cls, fn) { const b = el('button', cls, txt); b.onclick = fn; return b; }
function noApp() { toast('Isso só funciona no app (.exe)'); }
function novos(r) { if (Array.isArray(r)) toast(r.length ? `${r.length} ${r.length === 1 ? 'jogo novo' : 'jogos novos'}: ${r.slice(0, 3).join(', ')}` : 'Nenhum jogo novo'); }
async function act(fn, after) { if (!L) return noApp(); const r = await fn(); if (after) after(r); showSec(sec, true); }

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
    const r = el('div', 'mrow'); r.append(el('span', '', 'Iniciar junto com o Windows'), btn(c.startup ? 'Ligado' : 'Desligado', c.startup ? 'on' : '', () => act(() => L.setStartup(!c.startup)))); MB.append(r);
    MB.append(el('p', 'd', 'Configurações e artes ficam em Documentos\\Launcher Big UI.'));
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
  const inNav = nav.includes(cur), list = inNav ? nav : body, i = list.indexOf(cur);
  if (k === 'Escape') { if (inNav || i < 0) closeMenu(); else focusNav(); return true; }
  if (k === 'ArrowDown' || k === 'ArrowUp') { const n = list[Math.min(list.length - 1, Math.max(0, (i < 0 ? 0 : i) + (k === 'ArrowDown' ? 1 : -1)))]; if (n) n.focus(); return true; }
  if (k === 'ArrowRight') { if (inNav && body[0]) body[0].focus(); else if (!inNav && body[i + 1]) body[i + 1].focus(); return true; }
  if (k === 'ArrowLeft') { if (!inNav) { if (i > 0 && body[i - 1].parentElement === cur.parentElement) body[i - 1].focus(); else focusNav(); } return true; }
  if (k === 'Enter') { if (cur && cur.click) cur.click(); return true; }
  return false;
}

// ---------- Aviso de jogo novo ----------
let newsIds = [];
function showNews(ids) {
  const gs = ids.map(id => ALL.find(g => g.id === id)).filter(Boolean); if (!gs.length) return;
  newsIds = gs.map(g => g.id);
  $('newsT').textContent = gs.length === 1 ? '1 jogo novo encontrado' : `${gs.length} jogos novos encontrados`;
  $('newsS').textContent = gs.slice(0, 3).map(g => g.name).join(' · ') + (gs.length > 3 ? ` · +${gs.length - 3}` : '') + ' — A ou Enter abre';
  const c = gs[0].cover; $('newsCover').style.backgroundImage = c ? `url("${c}")` : '';
  $('news').hidden = false; clearTimeout(showNews.h); showNews.h = setTimeout(hideNews, 6000);
}
function hideNews() { $('news').hidden = true; newsIds = []; }
function newsOpen() { return !$('news').hidden && newsIds.length; }
function goNews() {
  // vai pro primeiro jogo novo no carrossel
  const id = newsIds[0]; hideNews(); if (tab !== 'todos') setTab('todos');
  const k = list.findIndex(g => g.id === id); if (k >= 0) { i = k; show(); }
}
$('news').onclick = goNews;
if (!L) setTimeout(() => showNews(ALL.filter(g => g.store === 'pc' || g.store === 'riot').slice(0, 2).map(g => g.id)), 1500);
if (L && L.onNew) L.onNew(ids => setTimeout(() => showNews(ids), 900));

drawTabs(); drawRow(); show(true);
addEventListener('resize', () => show());
// arte nova baixada da internet: atualiza sem perder o jogo selecionado
if (window.launcher && window.launcher.onUpdate) window.launcher.onUpdate(games => {
  const cur = list[i] && list[i].id; ALL = games; list = filt();
  i = Math.max(0, list.findIndex(g => g.id === cur)); drawRow(); show(true);
  for (const g of ALL) if (g.hero) new Image().src = g.hero;
  if (menuOpen()) showSec(sec);
});
}
