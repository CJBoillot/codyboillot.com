# Instructions for AI agents (ChatGPT, Claude)

Read `COLLABORATION.md` in this folder before any change. In short:

- Work only inside `private/turret-gunner-OaFzm3OAtaca/`. The rest of the repo is Cody's live website.
- Never push to `main`. Use a branch named `chatgpt/<topic>` or `claude/<topic>` and open a pull request. Cody merges, and every merge to `main` deploys live.
- Respect file ownership and the shared interfaces listed in `COLLABORATION.md`.
- Before opening a PR: `node tools/bump-version.mjs`, run the smoke test (`node tools/smoke-test.mjs` with `python3 -m http.server 8123` running in this folder), and check the phone viewport.
- ChatGPT without write access: deliver complete files or exact edits with file paths; Cody passes them to Claude, who commits them on a `chatgpt/<topic>` branch.
- No build step, no new dependencies, no secrets, no blood, original content only.
