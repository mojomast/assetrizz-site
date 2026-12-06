import { $, $$, esc, spriteUrl, getJSON, hl, sleep, reduced } from './util.js';
import { snd } from './sound.js';

export async function initFlow(catalog) {
  const [demo, spec, schemas] = await Promise.all([getJSON('./data/demo-steps.json'), getJSON('./data/meadow-spec.json'), getJSON('./data/schemas.json')]);
  const steps = demo.steps;
  const isOk = (s) => (s.result ? s.result.ok !== false : s.ok !== false);

  /* ---- the recorded run ---- */
  const list = $('#runlist');
  list.innerHTML = steps.map((s, i) => `<li><button type="button" data-i="${i}" class="${isOk(s) ? '' : 'bad'}"><span class="ix">${String(i + 1).padStart(2, '0')}</span><span>${esc(s.title)}<small>${esc(s.tool)}${isOk(s) ? '' : ' · returned an error'}</small></span></button></li>`).join('');
  const parseIf = (v) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (e) { return v; } };
  let cur = 0, playing = false, gen = 0;
  function show(i, fx) {
    cur = i;
    const s = steps[i];
    $$('#runlist button').forEach((b) => b.setAttribute('aria-current', b.dataset.i == i ? 'true' : 'false'));
    const args = s.args ? Object.fromEntries(Object.entries(s.args).map(([k, v]) => [k, k === 'spec' || k === 'project' ? parseIf(v) : v])) : null;
    let body = `<h3>${esc(s.title)}</h3>${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}`;
    const preview = s.tool === 'assetrizz_audio' ? ' <span class="badge pre">preview</span>' : '';
    body += `<div class="lab">tool${preview}</div><div><span class="badge info">${esc(s.tool)}</span> ${isOk(s) ? '<span class="badge rel">ok</span>' : '<span class="badge" style="background:var(--red);color:#2a0606">error envelope</span>'}</div>`;
    if (args) body += `<div class="lab">arguments</div><pre class="code" style="max-height:230px">${hl(args)}</pre>`;
    if (s.result) body += `<div class="lab">result${s.result.ok === false ? ' (what the model sees)' : ''}</div><pre class="code" style="max-height:260px">${hl(s.result)}</pre>`;
    if (s.manifest) body += `<div class="lab">manifest the agent wrote</div><pre class="code" style="max-height:260px">${hl(s.manifest)}</pre>`;
    if (s.before) body += `<div class="lab">headless check: scripted bot</div><pre class="code" style="max-height:260px">${hl({ before: s.before, before_final: s.before_final, after: s.after, final: s.final })}</pre>`;
    $('#runbody').innerHTML = body;
    if (fx && !isOk(s)) { const v = $('#runview'); v.classList.remove('shake'); void v.offsetWidth; v.classList.add('shake'); snd.bump(); }
  }
  list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { stop(); show(+b.dataset.i, true); } });
  $('#run-prev').addEventListener('click', () => { stop(); show(Math.max(0, cur - 1), true); });
  $('#run-next').addEventListener('click', () => { stop(); show(Math.min(steps.length - 1, cur + 1), true); });
  function stop() { playing = false; gen++; $('#run-play').textContent = '▶ Replay the run'; }
  $('#run-play').addEventListener('click', async () => {
    if (playing) return stop();
    playing = true; const my = ++gen; $('#run-play').textContent = '■ Stop';
    for (let i = 0; i < steps.length; i++) {
      if (my !== gen) return;
      show(i, true);
      const li = list.children[i]; if (li) list.scrollTop = li.offsetTop - 120;
      await sleep(i === 0 ? 900 : 1500);
    }
    if (my === gen) stop();
  });
  show(0);

  /* ---- the compose lab ---- */
  const cv = $('#compose'), ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const by = Object.fromEntries(catalog.items.map((i) => [i.slug, i]));
  const imgs = {};
  const load = (slug) => new Promise((res) => { if (imgs[slug]) return res(imgs[slug]); const im = new Image(); im.onload = () => { imgs[slug] = im; res(im); }; im.onerror = () => res(null); im.src = spriteUrl(slug); });
  const P = spec.style + '/';
  const T = 32;
  const grass = P + spec.terrain[0].tile, pathOk = P + spec.terrain[1].tile, pathBad = P + 'tiles/floor/dirt_path_base';
  await Promise.all([grass, pathOk, pathBad, ...spec.place.map((p) => P + p.slug)].map(load));
  const props = spec.place.map((p) => {
    const slug = P + p.slug, it = by[slug], pv = it.pivot || { x: 0.5, y: 1 };
    return { slug, x: p.at[0] * T - it.w * pv.x, y: p.at[1] * T - it.h * pv.y, bottom: p.at[1] * T };
  }).sort((a, b) => a.bottom - b.bottom);
  let animGen = 0;
  function terrain(pathSlug, flag) {
    ctx.fillStyle = '#0d0a26'; ctx.fillRect(0, 0, 640, 360);
    const [gx, gy, gw, gh] = spec.terrain[0].rect, [px, py, pw, ph] = spec.terrain[1].rect;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) ctx.drawImage(imgs[grass], (gx + x) * T, (gy + y) * T);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      ctx.drawImage(imgs[pathSlug], (px + x) * T, (py + y) * T);
      if (flag) { ctx.fillStyle = 'rgba(255,107,107,.38)'; ctx.fillRect((px + x) * T, (py + y) * T, T, T); }
    }
    if (flag) { ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 3; ctx.strokeRect(px * T + 1.5, 1.5, pw * T - 3, 357); }
  }
  async function composeFixed() {
    const my = ++animGen; const issue = $('#c-issue');
    terrain(pathOk, false);
    issue.hidden = false; issue.className = 'issue fixed';
    issue.innerHTML = `<b>ok: true</b> · ${steps[8].result.layers} layers · issues: [] · the compiler accepted the spec.`;
    for (const p of props) {
      if (my !== animGen) return; await sleep(380);
      ctx.drawImage(imgs[p.slug], Math.round(p.x), Math.round(p.y));
      snd.blip(520, 780, 0.05, 'square', 0.03);
    }
    // redraw in y-sorted order is already respected by the sort above
  }
  function composeFirst() {
    animGen++; terrain(pathBad, true);
    const is = steps[7].result.issues[0], issue = $('#c-issue');
    issue.hidden = false; issue.className = 'issue';
    issue.innerHTML = `<b>ok: false · ${esc(is.code)}</b><br>${esc(is.message)}<br><span style="color:var(--lime)">fix: ${esc(is.fix)}</span>`;
    const v = cv; v.classList.remove('shake'); void v.offsetWidth; v.classList.add('shake'); snd.bump();
  }
  $('#c-fixed').addEventListener('click', composeFixed);
  $('#c-first').addEventListener('click', composeFirst);
  terrain(pathOk, false); // static first frame
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); composeFixed(); } }, { threshold: 0.5 }).observe(cv);

  /* ---- schemas ---- */
  const view = $('#schema-view');
  function showSchema(k) { $$('[data-schema]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.schema === k)); view.innerHTML = hl(schemas[k]); }
  $$('[data-schema]').forEach((b) => b.addEventListener('click', () => showSchema(b.dataset.schema)));
  showSchema('SCHEMA_SEARCH');
}
