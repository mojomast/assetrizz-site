import { $, $$, esc, hl, copyButtons, sleep, spriteUrl } from './util.js';
import { snd } from './sound.js';

const MODES = [
  { id: 'on_demand', name: 'on_demand (default)', d: 'Search uses the bundled catalog. When you place, render or preview an asset, the plugin downloads that one PNG from the pinned GitHub raw URL, verifies its SHA-256 against the catalog, and caches it.',
    sim: (slug) => [`> assetrizz_scene {"op":"place","slug":"${slug}","x":96,"y":64}`, '· PNG not on disk yet', '· fetch: one file, pinned tag v0.1.0, allow-listed host and path, redirects off, 5 MiB cap', '· SHA-256 matches the catalog ✓ → cached under the plugin data directory', '{"ok": true}  # layer placed'] },
  { id: 'local', name: 'local', d: 'Same catalog, but PNGs are read from a library directory you install once: the full 1.65 GB tree, or chosen style packs (pixel_32 is 872 files, about 4 MB). Missing files may still be fetched one at a time into that directory. Bulk downloads are user-initiated only.',
    sim: (slug) => [`> assetrizz_scene {"op":"place","slug":"${slug}","x":96,"y":64}`, '· found in your local library directory', '· SHA-256 matches the catalog ✓ (no network)', '{"ok": true}  # layer placed'] },
  { id: 'offline', name: 'offline', d: 'No network at all. Search still works. Placing or rendering fails unless the PNG is already in the local library or the on-demand cache. A library_path checkout is still used when set.',
    sim: (slug) => [`> assetrizz_scene {"op":"place","slug":"${slug}","x":96,"y":64}`, '· PNG not on disk, and offline mode never fetches', '{"ok": false, "code": "offline"}  # an asset that isn’t on disk fails with offline', '', '# with the PNG already in the local library or cache, the same call succeeds'] },
];
const GUARDS = [
  ['iron_shield', 'icons/armor/iron_shield_plain', 'No model-triggered downloads', 'assetrizz_search never touches the network. assetrizz_scene may fetch one pinned, hash-verified PNG per asset (not at all in offline mode). Bulk downloads are a pane button and a CLI only.'],
  ['brass_key', 'icons/valuable/brass_key_plain', 'Pinned and verified', 'Fetches go only to the pinned tag of mojomast/assetrizz through the Hermes SSRF guard, with redirects off, a host and path allow-list, a 5 MiB cap and a timeout. Each file is checked against its SHA-256, and a mismatch is not kept.'],
  ['compass', 'icons/tool/compass_plain', 'Path containment', 'Tool arguments can’t name a file or directory. Every output is confined, after symlink resolution, to the plugin data directory or your export directory. The export directory is set by you, never by an argument.'],
  ['oil_lantern', 'icons/tool/oil_lantern_plain', 'Subprocesses', 'Search and scene composing start none. Synthesis and MIDI export run in-process. A separate process starts only for FFmpeg (Ogg, MP3, FLAC) and a music render with the tools you named in your own music_config.'],
  ['bound_book', 'icons/valuable/bound_book_plain', 'Untrusted text', 'Asset names, tags and descriptions are treated as data, not instructions. Control characters are stripped from tool results, and the pane uses text nodes, not HTML.'],
  ['folded_map', 'icons/valuable/folded_map_plain', 'No secrets, small footprint', 'There are no credentials and requires_env is empty. Writes go under the plugin data directory and, if you set them, your export or library folders. Removing a local library needs confirmation.'],
];

const PRE = 'pixel_32/';
export function initDocs() {
  /* modes */
  let mode = 'on_demand';
  const box = $('#modes');
  function drawModes() {
    box.innerHTML = MODES.map((m) => `<button type="button" class="mode" data-m="${m.id}" aria-pressed="${m.id === mode}"><b>${m.name}</b><small>${m.id === 'on_demand' ? 'one pinned file at a time' : m.id === 'local' ? 'read from a folder you installed' : 'no network, ever'}</small></button>`).join('');
    $('#mode-desc').textContent = MODES.find((m) => m.id === mode).d;
    $('#mode-out').textContent = '(press the button)';
  }
  box.addEventListener('click', (e) => { const b = e.target.closest('.mode'); if (b) { mode = b.dataset.m; drawModes(); } });
  $('#mode-try').addEventListener('click', async () => {
    const out = $('#mode-out'); out.textContent = '';
    const lines = MODES.find((m) => m.id === mode).sim('pixel_32/props/object/oak_tree_plain');
    for (const l of lines) { out.textContent += l + '\n'; snd.blip(520, 620, 0.03, 'square', 0.02); await sleep(380); }
    if (mode === 'offline') { out.classList.remove('shake'); void out.offsetWidth; out.classList.add('shake'); snd.bump(); }
  });
  drawModes();
  $('#guards').innerHTML = GUARDS.map(([, ico, t, p]) => `<div class="guard px-box rv"><img class="pix" src="${spriteUrl(PRE + ico)}" alt=""><div><h4>${esc(t)}</h4><p>${esc(p)}</p></div></div>`).join('');

  /* quickstart */
  const PROMPT_REL = 'Search assetrizz for pixel_32 grass and dirt path tiles, then compose a 640×320 meadow with a path, a couple of trees and a ranger. Render a PNG.';
  const PROMPT_AUDIO = 'Make a coin pickup, a footstep and a win jingle for my game, export them for Godot, and write an 8-bar loop for the overworld.';
  const PROMPT_LONG = `Use the assetrizz tools to give this game real art and sound. Keep it small and offline.

1. Start with a table of what the game needs: each sprite or tile, each sound event and the music, with
   the file name you'll use for each. Show it to me before you call any tool.
2. Search the catalog for each sprite (assetrizz_search), pixel_32 style unless I say otherwise.
   Don't download anything or use files outside the catalog.
3. Compose one background scene with assetrizz_scene op=compose. If the compiler reports issues, fix the
   spec and retry.
4. Run assetrizz_audio op=doctor first. Then make the sound effects with synthesis only, no sample
   libraries: read the recipe you want with sfx_recipes, sfx_render the set, sfx_export for the web as Ogg.
5. Write the music as notes (music_validate, then music_midi). Only call music_render if doctor says
   FluidSynth and my music_config are set up. If they aren't, keep the music as MIDI and tell me so.
6. Copy the outputs into the project, wire them in, run the project, and tell me what you verified and
   what you couldn't (for example, that you can't hear audio).`;
  const cp = (t) => `<div class="cp"><button type="button">COPY</button><pre class="code">${esc(t)}</pre></div>`;
  const TABS = {
    rel: `<div class="banner px-box" style="margin-bottom:1.2rem"><span class="badge rel">Released</span><span>v0.2.0: <code>assetrizz_search</code> and <code>assetrizz_scene</code>, with the Desktop pane on Hermes Desktop 0.23+.</span></div>
      <ol class="steps">
        <li><h4>Install the plugin</h4>${cp('hermes plugins install assetrizz\nhermes plugins enable assetrizz')}<p class="fine">That's the Hermes plugin-catalog listing. Straight from GitHub works too: <code>hermes plugins install mojomast/assetrizz-hermes</code>. To pin a release, pass the 40-character commit SHA of a release tag as <code>--ref</code> (it doesn't take a tag name).</p></li>
        <li><h4>Ask for something</h4>${cp(PROMPT_REL)}<p class="fine">Search works immediately from the bundled catalog. With the default <code>on_demand</code> mode, the single PNG you place or render is fetched once, hash-verified and cached.</p></li>
        <li><h4>Check it</h4><p>The first search builds a lean SQLite + FTS5 index in the plugin data directory, usually in a couple of seconds. Renders come back as file paths under the export directory; the plugin never writes into your project itself.</p></li>
      </ol>`,
    pre: `<div class="banner px-box" style="margin-bottom:1.2rem"><span class="badge pre">Preview · not released</span><span>This is the open pull request <a href="https://github.com/mojomast/assetrizz-hermes/pull/3">#3</a>, branch <code>feat/audio-skills</code>, versioned 0.3.0 in its files. It isn't merged, tagged or in the catalog listing. Install from a checkout of that branch, as the README describes for trying unreleased changes.</span></div>
      <ol class="steps">
        <li><h4>Install from the branch</h4>${cp('git clone --branch feat/audio-skills https://github.com/mojomast/assetrizz-hermes\ncd assetrizz-hermes\npip install -e ".[audio]"          # Pillow, plus NumPy for the audio tool\n# then copy or symlink the folder into your Hermes plugins directory')}<p class="fine">Install into the Python environment Hermes runs in.</p></li>
        <li><h4>Or add NumPy only</h4>${cp('pip install "numpy>=2.1,<3"')}<p class="fine">Without NumPy the search and scene tools work as before, and <code>assetrizz_audio</code> answers <code>audio_tool_missing</code> with the fix.</p></li>
        <li><h4>Check your setup</h4><p>Ask the agent to call <code>assetrizz_audio</code> with:</p>${cp('{"op": "doctor"}')}<p class="fine">It reports what's available (NumPy, FFmpeg, FluidSynth, your music configuration, the bundled skills) and installs nothing.</p></li>
        <li><h4>Ask for sound</h4>${cp(PROMPT_AUDIO)}</li>
        <li><h4>Or run the whole demo prompt</h4>${cp(PROMPT_LONG)}<p class="fine">On a machine with NumPy and FFmpeg but no FluidSynth, that's what the demo shows: sprites and scene from the catalog, five sound effects synthesized and exported as Ogg, and the music as a MIDI file.</p></li>
      </ol>`,
  };
  const body = $('#qs-body');
  function tab(k) { body.innerHTML = TABS[k]; $('#t-rel').setAttribute('aria-pressed', k === 'rel'); $('#t-pre').setAttribute('aria-pressed', k === 'pre'); copyButtons(body); }
  $('#t-rel').addEventListener('click', () => tab('rel')); $('#t-pre').addEventListener('click', () => tab('pre'));
  tab('rel');
}
