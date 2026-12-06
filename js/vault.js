import { $, $$, esc, spriteUrl, getJSON, hl, copyButtons } from './util.js';

export async function initVault(hooks = {}) {
  const cat = await getJSON('./data/catalog.json');
  const items = cat.items;
  items.forEach((i) => { i.hay = (i.slug.replace(/[\/_]/g, ' ') + ' ' + i.tags.replace(/_/g, ' ') + ' ' + i.desc).toLowerCase(); i.sj = i.subject.replace(/_/g, ' '); });
  $('#n-items').textContent = items.length.toLocaleString('en-US');
  const state = { q: '', style: 'all', cat: 'all', shown: 120, sel: null, list: [] };
  const PAGE = 120;
  const styleNames = ['all', 'pixel_32', 'pixel_16bit', 'retro_8bit', 'monochrome_1bit'];

  function run() {
    const toks = state.q.toLowerCase().split(/[\s,]+/).filter(Boolean).map((t) => t.replace(/_/g, ' '));
    const res = [];
    for (const it of items) {
      if (state.style !== 'all' && it.style !== state.style) continue;
      if (state.cat !== 'all' && it.cat !== state.cat) continue;
      let score = 0, okAll = true;
      for (const t of toks) {
        const re = new RegExp('(^|[^a-z0-9])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        if (!re.test(it.hay)) { okAll = false; break; }
        if (it.sj === t) score += 6; else if (it.sj.startsWith(t)) score += 3; if (it.slug.includes(t.replace(/ /g, '_'))) score += 2;
      }
      if (okAll) res.push([score, it]);
    }
    res.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id);
    state.list = res.map((r) => r[1]);
  }

  function chips() {
    const cnt = {}; items.forEach((i) => { cnt[i.style] = (cnt[i.style] || 0) + 1; });
    $('#f-style').innerHTML = '<span class="lbl">style</span>' + styleNames.map((s) => `<button type="button" class="fchip" data-style="${s}" aria-pressed="${state.style === s}">${s === 'all' ? 'all' : s} ${s === 'all' ? items.length : cnt[s]}</button>`).join('');
    const pool = items.filter((i) => state.style === 'all' || i.style === state.style);
    const cc = {}; pool.forEach((i) => { cc[i.cat] = (cc[i.cat] || 0) + 1; });
    const cats = Object.entries(cc).sort((a, b) => b[1] - a[1]);
    if (state.cat !== 'all' && !cc[state.cat]) state.cat = 'all';
    $('#f-cat').innerHTML = '<span class="lbl">category</span>' + [['all', pool.length], ...cats].map(([c, n]) => `<button type="button" class="fchip" data-cat="${c}" aria-pressed="${state.cat === c}">${c} ${n}</button>`).join('');
  }

  function renderSlots(reset) {
    const box = $('#slots');
    if (reset) { box.innerHTML = ''; state.shown = PAGE; box.scrollTop = 0; }
    const from = reset ? 0 : box.children.length;
    const frag = document.createDocumentFragment();
    state.list.slice(from, state.shown).forEach((it) => {
      const b = document.createElement('button');
      b.className = 'slot'; b.type = 'button'; b.setAttribute('role', 'option'); b.dataset.slug = it.slug; b.title = it.slug;
      b.setAttribute('aria-selected', state.sel && state.sel.slug === it.slug ? 'true' : 'false');
      b.innerHTML = `<img class="pix" loading="lazy" decoding="async" width="${Math.min(it.w, 64)}" height="${Math.min(it.h, 64)}" src="${spriteUrl(it.slug)}" alt="${esc(it.sj)}">`;
      frag.append(b);
    });
    box.append(frag);
    const n = state.list.length;
    $('#count').textContent = n ? `${n.toLocaleString('en-US')} MATCH${n === 1 ? '' : 'ES'}${state.q ? ' FOR “' + state.q.toUpperCase() + '”' : ''} · IN THIS SAMPLE` : 'NO MATCHES IN THIS SAMPLE. TRY “TREE”, “COIN” OR “SWORD”.';
    $('#more').hidden = state.shown >= n;
  }

  function detail(it) {
    state.sel = it;
    $$('.slot').forEach((s) => s.setAttribute('aria-selected', s.dataset.slug === it.slug ? 'true' : 'false'));
    const sc = Math.max(1, Math.floor(200 / Math.max(it.w, it.h)));
    const get = { op: 'get', slug: it.slug };
    const place = { op: 'place', slug: it.slug, x: 96, y: 64 };
    const tags = it.tags.split(' ').filter(Boolean).slice(0, 14);
    $('#detail').innerHTML = `
      <h3>${esc(it.slug)}</h3>
      <div class="prev"><img class="pix" src="${spriteUrl(it.slug)}" width="${it.w * sc}" height="${it.h * sc}" alt="${esc(it.sj)} sprite, ${it.w} by ${it.h} pixels"></div>
      <table class="dl"><tr><th>id</th><td>${it.id}</td></tr><tr><th>style</th><td>${it.style}</td></tr><tr><th>kind</th><td>${it.cat} / ${it.sub}</td></tr>
      <tr><th>size</th><td>${it.w}×${it.h}px${it.alpha ? ', transparent' : ''}${it.tile ? ', tileable' : ''}</td></tr>
      ${it.pivot ? `<tr><th>pivot</th><td>${it.pivot.x}, ${it.pivot.y}</td></tr>` : ''}
      <tr><th>sha-256</th><td><code>${it.sha}…</code></td></tr><tr><th>license</th><td>original, generated for Kyle Durepos</td></tr></table>
      <div class="tagl">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
      <p class="fine" style="margin:0 0 .5rem">${esc(it.desc)}</p>
      <div class="cp"><button type="button">COPY</button><pre class="code">// the agent inspects it
assetrizz_search ${JSON.stringify(get)}
// then places it
assetrizz_scene ${JSON.stringify(place)}</pre></div>
      <p style="margin:.8rem 0 0"><a class="px-btn sm alt" href="${spriteUrl(it.slug)}" download>↓ PNG</a></p>`;
    copyButtons($('#detail'));
    $('#detail pre').innerHTML = esc($('#detail pre').textContent).replace(/(\/\/[^\n]*)/g, '<span class="tk-c">$1</span>');
  }

  function update(resetSel) {
    run(); chips(); renderSlots(true);
    if (resetSel && state.list[0]) detail(state.list[0]);
  }

  $('#q').addEventListener('input', (e) => { state.q = e.target.value.trim(); update(true); });
  $('#f-style').addEventListener('click', (e) => { const b = e.target.closest('[data-style]'); if (b) { state.style = b.dataset.style; update(true); } });
  $('#f-cat').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { state.cat = b.dataset.cat; update(true); } });
  $('#slots').addEventListener('click', (e) => { const b = e.target.closest('.slot'); if (b) { const it = items.find((i) => i.slug === b.dataset.slug); detail(it); hooks.onPick && hooks.onPick(it); } });
  $('#more').addEventListener('click', () => { state.shown += PAGE; renderSlots(false); });

  // initial: pixel_32, selected ranger_side
  state.style = 'all';
  run(); chips(); renderSlots(true);
  detail(items.find((i) => i.slug === 'pixel_32/characters/humanoid/ranger_side') || state.list[0]);

  // packs
  const have = new Set(items.map((i) => i.style));
  const max = Math.max(...cat.packs.map((p) => p.n));
  $('#packs').innerHTML = cat.packs.map((p) => {
    const h = have.has(p.name);
    return `<button type="button" class="pack${h ? ' has' : ''}" data-pack="${p.name}" ${h ? '' : 'aria-disabled="true"'} title="${h ? 'Filter the vault to this pack' : 'Not in this page’s sample; agents can still search it'}">
      <div class="pimg"><img class="pix" loading="lazy" src="./img/packs/${p.name}.webp" width="${p.w}" height="${p.h}" alt="Preview of the ${p.name} style"></div>
      <b>${p.name}</b><small>${p.n.toLocaleString('en-US')}${h ? ' · in sample' : ''}</small><div class="bar"><i style="--w:${(p.n / max * 100).toFixed(1)}"></i></div></button>`;
  }).join('');
  $('#packs').addEventListener('click', (e) => {
    const b = e.target.closest('.pack.has'); if (!b) return;
    state.style = b.dataset.pack; $('#q').value = ''; state.q = ''; update(true);
    $('#vault .searchbar').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  return cat;
}
