import { $, $$, esc, reduced, sleep, copyButtons } from './util.js';
import { snd } from './sound.js';
import { initVault } from './vault.js';
import { initFlow } from './flow.js';
import { initLab } from './lab.js';
import { initDocs } from './docs.js';

/* ---------- HUD: sound, CRT, score, stage ---------- */
let score = 0;
const fmt = (n) => String(n).padStart(6, '0');
function addScore(n, x, y) {
  score += n; $('#score').textContent = fmt(score);
  if (x != null) { const p = document.createElement('div'); p.className = 'pop'; p.textContent = '+' + n; p.style.left = x + 'px'; p.style.top = y + 'px'; document.body.append(p); setTimeout(() => p.remove(), 1000); }
}
function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), ms); }

$('#snd').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  if (snd.on) { snd.disable(); b.setAttribute('aria-pressed', 'false'); b.textContent = 'SOUND: OFF'; toast('Sound off. UI blips are silent again.'); return; }
  if (await snd.enable()) { b.setAttribute('aria-pressed', 'true'); b.textContent = 'SOUND: ON'; snd.chime(); toast('Sound on. Chiptune blips are synthesized live in your browser.'); }
  else toast('This browser has no Web Audio support.');
});
$('#crt').addEventListener('click', (e) => { const on = document.body.classList.toggle('nocrt'); e.currentTarget.setAttribute('aria-pressed', String(!on)); e.currentTarget.textContent = on ? 'CRT: OFF' : 'CRT: ON'; });
const HOVER = '[data-sfx], .px-btn, .fchip, .tile, .pack.has, .slot, .mode, summary, .vbtn, .coin, .runlist button';
document.addEventListener('mouseover', (e) => { if (snd.on && e.target.closest(HOVER)) snd.hover(); });
document.addEventListener('click', (e) => { if (snd.on && e.target.closest('button, a, summary') && !e.target.closest('#snd, .coin')) snd.click(); });

/* ---------- coins ---------- */
const coins = $$('[data-coin]'); let got = 0;
coins.forEach((c) => c.addEventListener('click', (e) => {
  if (c.classList.contains('got')) return;
  c.classList.add('got'); got++; const r = c.getBoundingClientRect(); addScore(100, r.left, r.top); snd.coin();
  if (got === coins.length) { addScore(1000, r.left, r.top - 30); snd.win(); toast(`ALL ${coins.length} COINS FOUND! +1000 BONUS`, 5000); }
  else if (got === 1) toast(`Coin! ${coins.length} are hidden on this page.`);
}));

/* ---------- wipe + navigation ---------- */
const wipe = $('#wipe');
wipe.innerHTML = Array.from({ length: 96 }, (_, i) => `<i style="--d:${Math.round(((i % 12) + Math.floor(i / 12)) * 22 + Math.random() * 60)}"></i>`).join('');
function go(id) {
  const el = document.getElementById(id); if (!el) return;
  if (reduced) { el.scrollIntoView(); return; }
  wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go');
  setTimeout(() => el.scrollIntoView({ behavior: 'auto' }), 330);
  setTimeout(() => wipe.classList.remove('go'), 900);
}
$$('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(a.dataset.go); history.replaceState(null, '', '#' + a.dataset.go); }));

/* ---------- hero ---------- */
$('#stars').innerHTML = Array.from({ length: 48 }, (_, i) => `<i style="left:${Math.random() * 100}%;top:${Math.random() * 62}%;--i:${i}"></i>`).join('');
(function parallax() {
  if (reduced) return;
  const bg = $('#bg'), fl = $$('.float');
  let mx = 0, my = 0, ticking = false;
  const apply = () => { ticking = false; const sy = Math.min(scrollY, 900);
    bg.style.transform = `translate3d(${-mx * 14}px, ${-my * 9 + sy * 0.18}px, 0)`;
    fl.forEach((f) => { const d = +f.dataset.depth; f.style.transform = `translate3d(${mx * d}px, ${my * d * 0.6 - sy * d * 0.004}px, 0)`; }); };
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; if (!ticking) { ticking = true; requestAnimationFrame(apply); } });
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(apply); } }, { passive: true });
})();

/* ---------- progress, stage label, reveal, counters ---------- */
const xp = $('.xp i');
const onScroll = () => xp.style.setProperty('--p', (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4));
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const stageIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) $('#hud-stage').textContent = e.target.dataset.stage; }), { rootMargin: '-45% 0px -50% 0px' });
$$('[data-stage]').forEach((s) => stageIO.observe(s));
function count(el) {
  const n = +el.dataset.count; if (reduced) return;
  const st = performance.now(), D = 900;
  const f = (now) => { const k = Math.min(1, (now - st) / D), q = Math.floor(k * 8) / 8; el.textContent = Math.round(n * q).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(f); else el.textContent = n.toLocaleString('en-US'); };
  requestAnimationFrame(f);
}
const revealIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return; e.target.classList.add('in'); revealIO.unobserve(e.target);
  $$('[data-count]', e.target).forEach(count); if (e.target.dataset.count) count(e.target);
}), { threshold: 0.12 });
const observeReveals = () => $$('.rv:not(.seen)').forEach((el) => { el.classList.add('seen'); revealIO.observe(el); });

/* ---------- stage select ---------- */
const MOSAIC = ['characters/humanoid/ranger_front', 'props/object/oak_tree_plain', 'icons/weapon/iron_sword_plain', 'icons/potion/health_potion_plain', 'props/object/chest_closed', 'icons/valuable/gold_coin_plain', 'props/object/pine_tree_plain', 'icons/valuable/cut_emerald_plain', 'props/object/small_rock_plain', 'icons/armor/iron_shield_plain', 'icons/tool/compass_plain', 'icons/valuable/brass_key_plain'];
const TILES = [
  { id: 'what', n: '1-1', t: 'The cartridge', d: 'What assetrizz is: three tools, three skills and the release board.', b: ['rel', 'Released'], mosaic: true },
  { id: 'vault', n: '1-2', t: 'Sprite vault', d: 'Search a curated sample of real PNGs from the 14,641, and pick a style pack.', b: ['rel', 'Released'], img: 'vault' },
  { id: 'run', n: '1-3', t: 'Agent run', d: 'The real search → scene → compose log, the tool schemas and a compose lab.', b: ['rel', 'Released'], img: 'flow' },
  { id: 'playtest', n: '1-4', t: 'Playtest', d: 'Meadow Ranger before and after. Drag the slider, then play both.', b: ['info', 'Demo'], img: 'before-after' },
  { id: 'audio', n: '1-5', t: 'Sound lab', d: 'Real synthesized effects and a MIDI piano roll. On an open PR, coming in 0.3.0.', b: ['pre', 'Preview'], img: 'audio' },
  { id: 'safe', n: '1-6', t: 'Safe mode', d: 'Offline modes, hash-pinned fetches and the guardrails around the model.', b: ['rel', 'Released'], img: 'safe' },
  { id: 'cast', n: '1-7', t: 'Riggable cast', d: '1,932 rigged characters, 580 accessories and 359 clothing packs, with the Character Studio.', b: ['rel', 'Live'], src: 'https://mojomast.github.io/assetrizz/assets/characters/rigchar_001_average_workwear/thumb.webp' },
  { id: 'integrate', n: '1-8', t: 'Integration', d: 'Copy-paste examples: catalog queries, rig rendering, kitbash, props and web sprites.', b: ['info', 'New'], mosaic: true },
  { id: 'qs', n: '1-9', t: 'Player one', d: 'Install steps for the release and for the audio preview branch, plus prompts.', b: ['info', 'Docs'], img: 'quickstart' },
];
const grid = $('#select-grid'); let sel = 0;
grid.innerHTML = TILES.map((t, i) => `<button type="button" class="tile${i === 0 ? ' sel' : ''}" role="option" data-id="${t.id}" aria-selected="${i === 0}">
  <span class="badge ${t.b[0]}">${t.b[1]}</span>
  <div class="th">${t.mosaic ? `<div class="mosaic">${MOSAIC.map((m) => `<img class="pix" src="./sprites/pixel_32/${m}.png" alt="" loading="lazy">`).join('')}</div>` : t.src ? `<img class="pix" src="${t.src}" alt="" loading="lazy" style="object-fit:contain;background:#0d0a26">` : `<img src="./img/${t.img}.webp" alt="" loading="lazy" width="1152" height="864">`}</div>
  <div class="meta"><div class="n">STAGE ${t.n}</div><h3>${esc(t.t)}</h3><p>${esc(t.d)}</p></div></button>`).join('');
const tiles = $$('.tile', grid), info = $('#infobar');
function pick(i, focus) { sel = (i + tiles.length) % tiles.length; tiles.forEach((t, k) => { t.classList.toggle('sel', k === sel); t.setAttribute('aria-selected', k === sel); }); info.textContent = `STAGE ${TILES[sel].n} · ${TILES[sel].t.toUpperCase()} — ${TILES[sel].d}`; if (focus) tiles[sel].focus({ preventScroll: true }); }
tiles.forEach((t, i) => { t.addEventListener('mouseenter', () => pick(i)); t.addEventListener('focus', () => pick(i)); t.addEventListener('click', () => go(t.dataset.id)); });
pick(0);
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, iframe, select')) return;
  const r = $('#select').getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight * 0.8) return;
  const cols = Math.max(1, Math.round(grid.clientWidth / tiles[0].getBoundingClientRect().width));
  const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
  if (k) { e.preventDefault(); pick(sel + k, true); snd.hover(); }
  else if (e.key === 'Enter' && document.activeElement === document.body) { go(TILES[sel].id); }
});

/* ---------- dialog (typewriter) ---------- */
const LINES = [
  'Hi! I’m a ranger from the catalog. Assetrizz is a game artist for your Hermes agent: a searchable library of 14,641 original 2D assets in 23 style packs.',
  'Ask for “pixel_32 grass and a dirt path” and the agent searches, then composes a scene PNG from real tiles and props. No image model, no surprises.',
  'A sound designer is on the way too: synthesized effects, and music written as notes. It’s on an open pull request, so call it a preview until 0.3.0 ships.',
  'Everything stays in two folders, and nothing downloads unless you allow it. Let’s go look at the vault!',
];
(function dialog() {
  const el = $('#dlg-text'), box = $('.dialog'); let i = 0, typing = false, skip = false, started = false;
  async function type(txt) {
    typing = true; skip = false;
    if (reduced) { el.textContent = txt; typing = false; return; }
    el.textContent = '';
    for (let k = 1; k <= txt.length; k++) { if (skip) break; el.textContent = txt.slice(0, k); if (k % 3 === 0) snd.blip(300 + (k % 5) * 40, 340, 0.02, 'square', 0.012); await new Promise((r) => setTimeout(r, 18)); }
    el.textContent = txt; typing = false;
  }
  box.addEventListener('click', () => { if (typing) { skip = true; return; } i = (i + 1) % LINES.length; type(LINES[i]); });
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting && !started) { started = true; type(LINES[0]); } }, { threshold: 0.6 }).observe(box);
  el.textContent = LINES[0];
})();

/* ---------- playtest: compare + game ---------- */
(function playtest() {
  const c = $('#cmp'), r = $('input', c); r.addEventListener('input', () => c.style.setProperty('--x', r.value + '%'));
  const f = $('#game'), base = './demo/meadow-ranger/index.html';
  let mode = 'after';
  function set(m) { mode = m; $('#g-after').setAttribute('aria-pressed', m === 'after'); $('#g-before').setAttribute('aria-pressed', m === 'before'); $('#g-st').textContent = m === 'after' ? 'AFTER · art + sound' : 'BEFORE · boxes, silent'; f.src = base + (m === 'before' ? '?assets=none' : ''); }
  $('#g-after').addEventListener('click', () => set('after')); $('#g-before').addEventListener('click', () => set('before'));
  $('#g-reload').addEventListener('click', () => { f.src = base + (mode === 'before' ? '?assets=none' : '') + (mode === 'before' ? '&' : '?') + 'r=' + Date.now(); });
})();

/* ---------- boot async sections ---------- */
(async () => {
  initDocs();
  try {
    const cat = await initVault({ onPick: () => addScore(0) });
    await initFlow(cat);
  } catch (e) { console.warn('vault/flow failed', e); $('#count').textContent = 'The sprite data could not be loaded.'; }
  try { await initLab(); } catch (e) { console.warn('lab failed', e); }
  observeReveals();
})();
copyButtons(document);
observeReveals();
