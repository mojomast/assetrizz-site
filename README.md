# ASSETRIZZ: showcase and docs

**Live:** https://mojomast.github.io/assetrizz-site/

A showcase and docs site for [assetrizz](https://github.com/mojomast/assetrizz) (14,641 original 2D game assets, 550 of them props, plus 1,932 riggable animated characters with 580 accessories and 359 clothing packs; the interactive [Character Studio](https://mojomast.github.io/assetrizz/) lives in the main repo) and its Hermes plugin, [assetrizz-hermes](https://github.com/mojomast/assetrizz-hermes). It's laid out like a level-select screen: a title screen, seven stages and a credits roll, with CRT scanlines, parallax, a typewriter dialogue box and chiptune UI sounds (muted until you click **SOUND**).

## What's on it

- **Sprite vault:** a live, searchable gallery of 935 real catalog PNGs (most of `pixel_32` plus samples of three other pixel packs), with a detail panel and the exact tool calls an agent would make. A pack picker shows all 23 styles with their real counts.
- **Agent run:** the real tool-call log from the Meadow Ranger demo, a compose lab that redraws the real compose spec in your browser with real tiles, and the real tool schemas.
- **Playtest:** a before/after slider and the playable Meadow Ranger demo game, before and after.
- **Sound lab (preview):** the real synthesized sound effects (with waveforms drawn from the files) and a piano roll that plays the real MIDI score.
- **Safe mode:** the three asset modes and the guardrails around the model.
- **Install:** steps for the released plugin and for the audio preview branch.

## Status (checked against GitHub on Dec 6, 2026)

- **v0.2.0** (Nov 11, 2026) is the current release: `assetrizz_search` and `assetrizz_scene` with `op=compose`. It's in the Hermes plugin catalog (NousResearch/hermes-agent #152771, merged Nov 11, 2026).
- **Audio** (`assetrizz_audio`, vendored sfx-skill and music-skill) is on the **open pull request** [#3](https://github.com/mojomast/assetrizz-hermes/pull/3), branch `feat/audio-skills`, versioned 0.3.0 in its files. It is **not merged and not released**, and the site labels it a preview everywhere.

Figures on the site were re-checked: 14,641 assets in 23 packs (from the catalog), 970 tokens for search + scene and 1,158 with audio (`evals/measure_schemas.py`), and 176 tests passing on the preview branch.

## Run it

A static site with no build step and no server code:

```sh
python3 -m http.server 8080
# open http://localhost:8080/
```

Optional headless check that clicks every widget and fails on any console error or 4xx (needs Chrome, or set `CHROME_BIN`):

```sh
npm install
node scripts/check.mjs http://localhost:8080/ shots/
```

Motion (flicker, parallax, typewriter, wipes, blinking) is turned off under `prefers-reduced-motion`.

`scripts/build_data.py` rebuilds `data/catalog.json` and `sprites/` from a local checkout of the library. It verifies every file against the catalog SHA-256 before copying it.

## Credits and licenses

See [NOTICE.md](NOTICE.md). The page code is MIT ([LICENSE](LICENSE)). The sprites are the library's files, shown with their owner's permission; the illustrations were generated for this site.
