# STARDUST — Gravity of the Universe

[English](README.md) | [简体中文](README.zh-CN.md)

**Original project by Soo Wai Lun · © 2026**  
[Original GitHub repository](https://github.com/waylone123/star-dust)

STARDUST is an immersive cosmic gravity game built with **Vite, TypeScript, and Three.js (WebGL2)**. Guide a stellar core, collect stardust, evolve, battle enemies and bosses, or experiment with gravity and particle formations in a cosmic sandbox.

Particle positions and velocities are simulated on the GPU using floating-point ping-pong textures.

## Game modes

- **Evolution:** Gather stardust, evolve, unlock upgrades and defeat bosses.
- **Survival:** Survive enemy waves and aim for a higher score.
- **Zen Mode:** Relax and interact with cosmic particles.
- **Sandbox:** Experiment with celestial bodies, gravity and particle formations.

## Play the game

Open `dist/index.html` directly in a browser. The game is bundled into a single HTML file with no external resources. A browser supporting WebGL2 and floating-point render targets is required.

If your settings or high scores are not saved when opening the file directly, use a local web server instead.

[Gameplay video](media/evolution.mp4) · [Screenshots](media/screenshots/)

## Local development

```bash
npm install
npm run dev       # Start the development server
npm run build     # Type-check and generate dist/index.html
npm run preview   # Preview the production build
```

## Deployment

The complete game is contained in `dist/index.html` and can be served by any static hosting provider:

- **Vercel / Netlify / Cloudflare Pages:** Build command: `npm run build`; output directory: `dist`.
- **GitHub Pages:** Publish `dist/index.html` to the publishing branch or `docs/`.
- **Self-hosting:** Upload the standalone HTML file to a web server.

## Controls

| Input | Action |
| --- | --- |
| Mouse movement | Guide your core |
| Hold left mouse button | Attract particles |
| Release left mouse button | Release a gravity pulse |
| Right mouse button | Repel |
| Space | Dash |
| Q / E or 1–7 | Switch formations / use skills |
| R | Ultimate ability |
| Mouse wheel | Zoom camera |
| Esc / P | Pause |
| F | Fullscreen |
| H | Hide interface |
| Backtick | Toggle performance panel |

**Touch controls:** Drag to move, hold to attract, use on-screen buttons for repel, dash, ultimate and formations, and pinch to zoom.

## Project structure

| File | Purpose |
| --- | --- |
| `src/shaders.ts` | Particle physics, 19 formations, celestial bodies, background and post-processing |
| `src/gfx.ts` | Renderer, GPU simulation, instanced celestial bodies and bloom |
| `src/game.ts` | Gameplay, enemies, bosses, abilities and sandbox |
| `src/data.ts` | Evolution stages, 37 upgrades, settings and records |
| `src/ui.ts` | User interface |
| `src/main.ts` | Application entry point |
| `src/audio.ts` | Procedural audio |
| `src/style.css` | Interface styling |
| `scripts/` | Automated tests and video capture (Python + Playwright) |

## Version 2 gameplay

- **Skills (1–7):** Switch formations while performing a skill (core convergence, tidal pull, ring slash, thrust, shockwave, mirror shield or collapse). Each skill has its own cooldown; pressing the same number again reactivates it when available.
- **Combos:** Chain different skills within three seconds to increase damage up to 2×.
- **Elite shields:** Use the skill indicated by the number above an elite enemy to break its shield, recover the cooldown and earn golden stardust.
- **Overload:** Triggered at a combo of 25 or more, with a cooldown between activations; faster skill recovery and 50% more damage.
- **Visual clarity:** White health ring and player marker, red enemy outlines, mouse guide line, edge indicators and background reference points.
- **Upgrades:** Upgrades are offered at levels 2 and 3, then every two levels. The camera moves closer in later stages.

## Testing and performance

The original project documentation reports the following tests from a Linux cloud container with two CPU cores, approximately 7 GB RAM, no dedicated GPU, Chromium 159, llvmpipe software rendering and a 1280×720 viewport.

| Quality | Particles | Frame time (software rendering) |
| --- | ---: | ---: |
| Low | 5,184 | 85.5 ms |
| Medium | 20,736 | 103.0 ms |
| High | 50,176 | 111.1 ms |
| Ultra | 102,400 | 137.5 ms |

These figures describe relative software-rendering costs, **not GPU performance**. The 60 FPS target has not been verified on real GPU hardware. Press the backtick key to check actual FPS.

- A 30-minute simulated survival session averaged 0.050 ms per game-logic tick, with a peak of 346 entities.
- After 60 mode switches, JavaScript heap usage rose from 4.5 to 4.9 MB; geometry and texture counts remained constant at 7 and 11.
- Browser acceptance tests: 33/33 passed over local HTTP, with no console errors.
- All 37 upgrades were individually tested and changed game state; this does not establish gameplay balance.
- Simulated touchscreen tests covered movement, holding, buttons and pinch-to-zoom.

To reproduce:

```bash
npm run build
pip install playwright
playwright install chromium
python3 -m http.server 8765 -d dist
```

In a separate terminal:

```bash
SD_URL=http://localhost:8765/index.html python3 scripts/modes.py
```

Additional scripts include `bot.py`, `upgrades.py`, `perf.py`, `video.py` and `shots.py`. Some scripts use the local path `/home/claude/shots/`; adjust it for your machine.

## Known limitations

- Human playthrough duration is unverified. In four automated V2 sessions, the bot won twice, completing successful runs in roughly 15–17 minutes. Estimated human playtime of 15–25 minutes requires real playtesting.
- Physical mobile devices have not been tested; procedural sound could not be auditioned in the original test environment.
- Collision detection uses direct iteration rather than spatial indexing.
- Visual particles respond to gravitational centers, flow fields and shockwaves, but do not simulate N-body gravity between individual particles.
- The death animation uses a fading core and dispersing particles; there is no separate cracking effect.
- Progress and settings use LocalStorage, not IndexedDB.
- The original documentation's screenshots and performance table include V1 test material; these results have not been independently rerun for the latest repository version.

## License and attribution

This project is source-available under the [STARDUST Source-Available Attribution License](LICENSE).

You may study, modify, and share substantively modified versions under its terms. Published playable derivatives must retain clear, visible author attribution and the original repository link on the main menu or an easily accessible Credits screen. Unchanged republication without permission is restricted, subject to platform terms and applicable law.

Third-party dependencies retain their own licenses.

**Original project by Soo Wai Lun · © 2026**
