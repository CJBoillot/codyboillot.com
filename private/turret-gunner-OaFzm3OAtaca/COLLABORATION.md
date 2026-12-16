# Turret Gunner: collaboration guide

This folder holds the playable web prototype of Turret Gunner. Three contributors work on it:

| Role | Who | Owns |
|------|-----|------|
| Product owner | Cody | Creative direction, feature priorities, **final approval of every merge** |
| Lead developer | Claude | Architecture, core gameplay systems, game logic and balancing, enemy AI, integration and deployment, the later Godot migration |
| Frontend and visual developer | ChatGPT | HUD and UI/UX, 3D environment and visuals, lighting and atmosphere, camera presentation, animations and visual feedback, mobile interface, mockups and assets, playtesting and bug reports |

## Where things are

- Repository: `https://github.com/CJBoillot/codyboillot.com` (public). This repo is Cody's whole personal website.
- Game folder: `private/turret-gunner-OaFzm3OAtaca/`. **Only work inside this folder.** Everything else in the repo is the live website and is off limits.
- Live build: https://codyboillot.com/private/turret-gunner-OaFzm3OAtaca/
- The `/private/` path is unlisted (not linked, `noindex`, blocked in `robots.txt`). It is not secret: the repo is public.

## How it is built, tested and deployed

- **Build:** none. Plain HTML, CSS and ES modules. three.js r187 is vendored in `lib/` and loaded through the import map in `index.html`. There is no bundler, no npm runtime dependencies, and no CDN.
- **Run locally:** from this folder, `python3 -m http.server 8123`, then open http://localhost:8123/. Debug URL options: `?wave=N` starts at wave N (11 is the boss), `?god` makes the player take no damage. `window.__tg` exposes game state for tests.
- **Test:** `cd tools && npm install` once, then, with the local server running, `node tools/smoke-test.mjs` (set `CHROME_PATH` if Chrome is not at `/usr/bin/google-chrome`). It loads the game on desktop and phone viewports, spawns every enemy type, and checks start, thumbstick, pause, restart and the console for errors. Screenshots go to `tools/out/` (git-ignored).
- **Deploy:** GitHub Pages serves the `main` branch of the whole repo. **Every merge to `main` goes live** at codyboillot.com in about a minute. There is no staging site, so `main` must always be playable.
- **Cache busting:** phones cache files for about 10 minutes. Every merge that changes the game must bump the build number with `node tools/bump-version.mjs`. This updates `version.txt`, every `?v=N` import, `TG_BUILD` and the `proto v0.N` label. A page that is already open sees the new `version.txt` and reloads itself.

## Ownership

Each file has one owner. The owner can change it freely. The other developer can make a **small** change to it when a feature needs one, and must list it under "Touches files owned by the other developer" in the PR description.

| File | Owner | What it holds |
|------|-------|---------------|
| `js/main.js` | Claude | Game loop, run state, combat, weapons, projectiles, enemy AI, waves, upgrades logic, input handling, HUD update logic |
| `js/data.js` | Claude | All tuning numbers: weapons, enemies (HP, speed, damage, hit spheres), upgrades, wave tables, modifiers |
| `js/terrain.js` | Claude | `groundH(x, d)` world shape, lanes, small math helpers. Changing the shape changes gameplay distances. |
| `tools/`, `version.txt` | Claude | Smoke test, version bump |
| `js/world.js` | ChatGPT | Sky, lights, fog, terrain mesh and colors, ocean, props, clouds, craters, atmosphere presets (night, fog) |
| `js/models.js` | ChatGPT | All enemy, prop and first-person gun models (placeholder low-poly art) |
| `js/particles.js` | ChatGPT | Particle effects (dust, sparks, smoke, fire, splash, flak, muzzle, glow) |
| `style.css`, HUD markup in `index.html`, icons, `manifest.webmanifest` | ChatGPT | HUD, menus, mobile controls layout |
| `js/audio.js` | Shared (Claude by default) | Synthesized sound effects |

UI behavior that lives in `main.js` (`updateHUD`, `banner`, `hitMarker`, `renderCards`, the touch and thumbstick handlers, the settings bindings) is Claude's file but ChatGPT's area. ChatGPT may change those functions directly and should say so in the PR.

## Shared interfaces (do not break these without agreeing first)

- **World:** `buildWorld(THREE, scene, M)` returns `{ boomLight, updateOcean(t), addCrater(pos, radius), setAtmosphere(mod) }`, where `mod` is `null`, `'night'` or `'fog'`. Visual terrain must follow `groundH(x, d)`, where `d = -z` is the distance out from the gun. Water is at `y = 0` beyond `d = 92` (`WATER_D`).
- **Models:** `M.make(type)` returns `{ root, mat, ...parts }` for types `rifleman, runner, sapper, para, armored, tank, boss, craft, transport, heli, bomber, crate`. Models face **+Z**. Optional parts used by the game: `body, legL, legR` (infantry animation), `chute` (para, crate), `turret` (vehicles), `ramp` (craft), `rotor` (heli), `props` (planes), `light` (sapper). Every mesh of one enemy shares `mat` (a `MeshLambertMaterial`) so the game can flash it on hit (emissive) and fade it on death (opacity). Infantry roots are scaled 1.35.
- **Hit spheres:** `data.js` lists each enemy's hit spheres `[x, y, z, radius, damageMultiplier]` in the model's local space. **If a model's size or shape changes, its spheres must change in the same PR** (ChatGPT may edit just the `spheres`, `boundY` and `boundR` fields and must say so).
- **Guns:** `M.gunMG()`, `M.gunCannon()`, `M.gunFlak()` return groups pointing down -Z with `userData.muzzle` (an Object3D at the barrel tip). The game sets `userData.kick` for recoil.
- **Particles:** `fx.burst(pos, kind, count)`, `fx.emit(pos, kind, count)`, `fx.update(dt)`, `fx.resize()`. New kinds can be added; existing kind names must stay.
- **DOM ids read by `main.js`:** `game, hud, vignette, arrows, crosshair, hitmarker, hptext, hpfill, wavetext, modtext, enemyfill, scraptext, pausebtn, ammoname, ammotext, weapons (.wbtn[data-w]), strikebtn, strikecd, stickzone, stick, stickknob, zoombtn, firebtn, banner, menu, playbtn, sens, vol, invert, mode, medaltext, ioshint, pause, resumebtn, sens2, stick2, vol2, invert2, mode2, restartbtn, quitbtn, inter, intertitle, intersub, cards, rerollbtn, repairbtn, nextbtn, end, endtitle, endstats, againbtn, loading, loaderr, ver`. Restyle or move them freely, but keep the ids (or rename them in `main.js` in the same PR). `body.touch` switches on touch controls; `.touchonly` elements show only then.

## Coding conventions

- Plain modern JavaScript (ES modules), 2-space indent, semicolons, `camelCase` for code, `kebab-case` for files and CSS ids are fine as they are.
- No build step and no new libraries without Cody's approval. Don't upgrade three.js without agreeing with Claude first.
- Tuning numbers go in `data.js`, not inside logic.
- Keep it fast on phones: reuse objects and pools, avoid allocations inside per-frame loops, prefer merged or instanced meshes, no real-time shadows, keep the device pixel ratio cap of 1.5 on touch devices. Test the phone viewport.
- Content rules: original names, art and content only (no copying existing games), stylized look, **no blood** (sparks, dust, white flashes), fictional unnamed factions, the player always defends.
- No secrets, API keys, analytics or external network calls.
- Don't restructure or rename files unless the change needs it, and say why in the PR.

## Branches, pull requests and merging

1. Branch from the latest `main`. Names: `claude/<short-topic>` or `chatgpt/<short-topic>`, for example `chatgpt/hud-redesign` or `claude/boss-ai`. One feature per branch.
2. Never push to `main` directly, and never push to, rebase or force-push the other developer's branch.
3. Before opening the PR: rebase on `main`, run `node tools/bump-version.mjs`, run the smoke test, and play a wave on a phone-sized viewport.
4. PR title: what the player will notice. PR description sections: **What changed**, **How I tested** (smoke test output, screenshots for visual changes), **Touches files owned by the other developer** (or "None"), **Open questions for Cody**.
5. Cody approves and merges. Merging deploys.
6. If two PRs are open, the second to merge rebases on `main`, resolves conflicts, and bumps the version again (take `main`'s number, then bump).
7. Found a bug in the other developer's area? Open a GitHub issue or note it in your PR, rather than fixing a large piece of their code yourself.

## When ChatGPT can read the repo but not write to it

ChatGPT's GitHub connector may only be able to read and search the repository. In that case:

1. ChatGPT reads the current code on `main`, then writes its change as complete replacement files or clearly marked edits (file path plus the exact code), along with a short PR-style description (What changed, How to test, Touches files owned by Claude, Open questions).
2. Cody pastes that into the Claude project thread.
3. Claude puts it on a `chatgpt/<topic>` branch as ChatGPT wrote it, credits ChatGPT in the commit, runs the smoke test, reports anything that breaks the shared interfaces back to Cody, and opens the PR for Cody to merge.
4. ChatGPT should always re-read the files from `main` before starting a new change, because the code moves between sessions.
