import { $, $$, esc, getJSON, hl, reduced } from './util.js';
import { snd } from './sound.js';

const BASE = './demo/meadow-ranger/assets/audio/';
const VARS = { start: 2, step: 3, coin: 2, bump: 2, win: 2 };

export async function initLab() {
  const [sfx, demo] = await Promise.all([getJSON('./data/sfx.json'), getJSON('./data/demo-steps.json')]);
  const dec = new OfflineAudioContext(1, 1, 44100);

  /* ---- SFX pads ---- */
  $('#pads').innerHTML = sfx.sounds.map((s) => {
    const n = VARS[s.id] || 1;
    return `<article class="pad px-box rv"><h4>${esc(s.id)}</h4><div class="rc">${esc(s.recipe)}</div><p class="nt">${esc(s.notes)}</p>
      <div class="vars">${Array.from({ length: n }, (_, k) => `<button type="button" class="vbtn" data-f="${s.id}_0${k + 1}" aria-label="Play ${s.id} variant ${k + 1}"><canvas width="176" height="76"></canvas><span>▶ var ${k + 1}</span></button>`).join('')}</div></article>`;
  }).join('');
  const bufs = {};
  async function wave(btn) {
    const f = btn.dataset.f;
    try {
      const r = await fetch(BASE + f + '.ogg'); const b = await dec.decodeAudioData(await r.arrayBuffer()); bufs[f] = b;
      const c = btn.querySelector('canvas'), g = c.getContext('2d'), d = b.getChannelData(0), W = c.width, H = c.height, step = Math.floor(d.length / W) || 1;
      g.fillStyle = '#0d0a26'; g.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x++) { let mn = 1, mx = -1; for (let j = 0; j < step; j++) { const v = d[x * step + j] || 0; if (v < mn) mn = v; if (v > mx) mx = v; } g.fillStyle = x % 2 ? '#22d3ee' : '#a78bfa'; const y1 = H / 2 - mx * H / 2, y2 = H / 2 - mn * H / 2; g.fillRect(x, y1, 1, Math.max(2, y2 - y1)); }
      btn.querySelector('span').textContent = `▶ ${b.duration.toFixed(2)} s`;
    } catch (e) { btn.querySelector('span').textContent = 'n/a'; }
  }
  $$('.vbtn').forEach(wave);
  $('#pads').addEventListener('click', (e) => {
    const btn = e.target.closest('.vbtn'); if (!btn || !bufs[btn.dataset.f]) return;
    const ctx = snd.ensure(), s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 0.85;
    s.buffer = bufs[btn.dataset.f]; s.connect(g).connect(ctx.destination); s.start();
    btn.classList.add('play'); setTimeout(() => btn.classList.remove('play'), bufs[btn.dataset.f].duration * 1000);
  });

  /* ---- MIDI piano roll ---- */
  const cv = $('#roll'), g = cv.getContext('2d');
  let song = null, ctxA = null, stopFn = null, t0 = 0, raf = 0;
  try {
    const bytes = new Uint8Array(await (await fetch(BASE + 'meadow-loop.mid')).arrayBuffer());
    song = MidiLite.parseMidi(bytes);
  } catch (e) { $('#m-info').textContent = 'MIDI unavailable'; }
  const colours = ['#22d3ee', '#a78bfa', '#ff5fa2', '#b6f24a', '#ffcf5a'];
  function draw(playhead) {
    const W = cv.width, H = cv.height; g.fillStyle = '#07051a'; g.fillRect(0, 0, W, H);
    if (!song) return;
    const lo = Math.min(...song.notes.map((n) => n.pitch)) - 2, hi = Math.max(...song.notes.map((n) => n.pitch)) + 2, rh = H / (hi - lo);
    g.strokeStyle = '#1b1650'; g.lineWidth = 1;
    for (let b = 0; b <= 8; b++) { const x = Math.round(W * b / 8) + .5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (const n of song.notes) { g.fillStyle = colours[n.ch % colours.length]; g.fillRect(Math.round(n.t / song.length * W), Math.round(H - (n.pitch - lo) * rh - rh), Math.max(3, Math.round(n.dur / song.length * W) - 1), Math.max(3, Math.round(rh) - 1)); }
    if (playhead != null) { g.fillStyle = 'rgba(255,207,90,.9)'; g.fillRect(Math.round(playhead * W), 0, 3, H); }
  }
  if (song) {
    const chans = new Set(song.notes.map((n) => n.ch)).size;
    $('#m-info').textContent = `${song.notes.length} NOTES · ${song.length.toFixed(1)} S · 8 BARS · 112 BPM`;
    draw(null);
  }
  function tick() { if (!stopFn) return; const ph = ((ctxA.currentTime - t0) % song.length) / song.length; draw(ph); raf = requestAnimationFrame(tick); }
  function stop() { if (stopFn) { stopFn(); stopFn = null; } cancelAnimationFrame(raf); draw(null); $('#m-play').textContent = '▶ Play the Meadow loop'; }
  $('#m-play').addEventListener('click', () => {
    if (!song) return; if (stopFn) return stop();
    ctxA = snd.ensure(); t0 = ctxA.currentTime + 0.05; stopFn = MidiLite.playMidi(ctxA, song, { loop: true, gain: 0.12 });
    $('#m-play').textContent = '■ Playing…'; if (!reduced) tick(); else draw(0);
  });
  $('#m-stop').addEventListener('click', stop);

  /* ---- JSON panels ---- */
  $('#sfx-json').innerHTML = hl(sfx);
  const d = demo.steps[10], r = demo.steps[18];
  $('#audio-notes').innerHTML = `<span class="tk-c">// assetrizz_audio {"op":"doctor"}</span>\n${hl(d.result)}\n\n<span class="tk-c">// assetrizz_audio {"op":"music_render","name":"meadow_loop"}</span>\n${hl(r.result)}`;
}
