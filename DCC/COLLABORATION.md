# DCC collaboration guide

How ChatGPT, Claude and Cody work on Delivery Command Center (DCC) without
overwriting each other. Keep this file current: update **Current work** whenever
you open or merge a pull request that touches `DCC/`.

> This repository is public and GitHub Pages serves every file in it, so this
> page is readable at `codyboillot.com/DCC/COLLABORATION.md`. Never put keys,
> passwords, client names or private notes here.

## 1. Roles and ownership

| Who | Owns |
|-----|------|
| **Cody** (Product Owner) | Priorities, acceptance, every merge to `main`. Nothing goes live without his yes. |
| **ChatGPT** (frontend) | UI/UX, visual design, HTML, CSS, rendering, responsive behavior, accessibility, graphical assets (`DCC/app/brand/`, `DCC/app/status/`, `DCC/shots/`), the landing page `DCC/index.html`. |
| **Claude** (backend) | Data model, sample data, storage and persistence, business rules and derived numbers, future APIs/database/auth, security, deployment, repository settings, integration of frontend work. |

When a change needs both sides, the owner of the larger part leads and asks the
other for review in the pull request.

## 2. What exists today (December 2026)

There is **no backend**. DCC is a static site:

- `DCC/index.html`: the landing page (problem, features, screenshots, "Enter the demo").
- `DCC/app/index.html`: the whole app, one 710 KB file with no build step and no framework.
  - lines ~10 to 1723: one `<style>` block (all CSS)
  - lines ~1725 to 1748: the page shell (sidebar, top bar, `<main id="main">`, drawer, modal, toast)
  - lines ~1750 to 4610: one `<script>` block, a single closure holding data, storage, rules, views and event handlers
- `DCC/app/config.js`: intentionally empty. A future database would set `window.DM_CONFIG` here.
- `DCC/app/brand/`, `DCC/app/status/`: logo and status badge images, loaded by relative path.
- `404.html`: sends wrong-case URLs such as `/dcc/` to `/DCC/`.

All data is fictional sample data, dated relative to today, saved only in the
visitor's browser (`localStorage`). The Supabase adapter in the code is dormant:
it switches on only if `config.js` supplies keys, and it does not. The draft
`schema.sql` kept in the project files covers only 5 of the app's 23
collections and is out of date. There is no login, no API and no server.

So the "backend / frontend boundary" today is a boundary **inside the script
block**, between the data layer and the rendering layer. Section 4 maps it.

## 3. How the code is put together (read before editing the script)

The app grew in rounds. Later rounds change earlier behavior by **wrapping or
redefining** earlier code further down the same file, rather than editing it in
place:

- `render()` is wrapped **10 times** (`render0b`, `render0c`, `render0g`,
  `render0h`, `render0p`, `render0i`, `render0a`, `render0l`, `renderK`, ...).
  Several wrappers also run one-time data fixes (seeding tickets, backlog,
  archived projects, the Data governance phase fix).
- Views are replaced by later versions: `vHome0` then `vHome` (defined twice),
  `vWork0` then `vWorkL` then `vWork`, `vSupport` twice, `addPersonModal` twice,
  `ivRefresh` twice. **The last definition in the file wins.**
- Many functions mix data and HTML: they compute numbers and build markup in the
  same function.

Consequences for both of us:

1. Editing an early definition may do nothing because a later one replaces it.
   Search the whole file for the name before editing.
2. Two people editing this one file at the same time will conflict in git, and a
   careless conflict fix can silently drop a feature.
3. Until the file is split (section 6), only **one** open pull request at a
   time may change `DCC/app/index.html`. See section 7.

## 4. The boundary inside the script

### Claude's side: data and rules (do not change without Claude)

| Area | Where (section comment or name) |
|------|------|
| Table list and date fields | `TABLES`, `DATEF` (top of script) |
| Sample data | `seed()` ("Sample data. All fictional."), `seedTickets`, `seedBacklog`, `tdSeed`, `dmSeed`, `enrichWork`, `demo1Prune`, the `ARCH0` archived projects, `S.releases` |
| Storage | "Storage" section: `KEY`, `Local`, `remote()`, `put()`, `del()`; `savePref`/`PREF` |
| Derived numbers and rules | "Lookups and derived numbers" (`evm`, `sprint`, `alloc`, `score`, `rate`, `raciCheck`), "Attention rules" (`attention`), `needsModel`, ceremony generation (`CER`, `weekMeetings`, `meetingsOn`), Work roll-ups (`tPct`, `isDone`, `tasksUnder`, `canDone`, roles/links rules), report data (`repData`, `repSections`, `repMarkdown`), transcript parsing (`parseTranscript`, `buildPrompt`, `importReply`) |
| One-time data fixes | the `if(S && !S.flag)` blocks inside the `render` wrappers |
| Demo modes | `DEMO1` (`?demo=one`), Reset, the import/export buttons |
| Test hook | `window.DCC` (exposes the live state `S`) |

### ChatGPT's side: presentation

Everything that turns data into pixels: the `<style>` block, the page shell
markup, the `v*` view functions and their HTML, `*HTML` builders, charts and
SVG (`burnSVG`, `roadmapHTML`, `infoHTML`, `h2*`), icons (`ICO`), navigation
markup (`navHTML`, sidebar, bottom bar), drag visuals, modals' layout, toasts,
theme.

### Shared (change only with a note to the other side)

`render()` and its wrappers, the router (`route0`, `route`, `VIEWS`, `PT`,
hash formats below), the main click handler ("Events" at the bottom), view
state variables (`view`, `curId`, `sel`, `space`, filters), and helpers both
sides call: `esc`, `iso`, `parse`, `today`, `add`, `fmt`, `rel`, `money`, `uid`,
`pers`, `person`, `proj`, `av`, `ptag`, `badge`, `toast`, `modal`.

**Rule for ChatGPT:** a view may read `S` and call the rule functions above. It
should not add, remove or rename fields, invent new collections, change seed
data, or change `KEY`. If a design needs new data, describe it in the pull
request and Claude adds it.

**Rule for Claude:** do not change markup, class names, CSS or layout to make a
data change work. Expose the data and let ChatGPT render it.

## 5. Data contracts

### State shape

All data lives in one object `S` (read it in the console with `DCC.S`). Each
collection is an array of rows with a string `id`. Ids for people are `u0`..,
projects `p1`.., and new rows use `uid(prefix)`.

| Collection | Key fields (beyond `id`) |
|-----|-----|
| `teams` | name |
| `people` | name, role, team_id, location, skills, bio, manager_id, kind, dotted[] |
| `assignments` | person_id, project_id, alloc (%), section_id |
| `projects` | name, client, color, owner_id, method (Scrum/...), phase, rag, start_date, end_date, budget, spent, progress, last_update, summary, sprint_len, sprint_start, sprint_base, standup, sprint_goal, prev_rag, archived_at |
| `initiatives` | project_id, key, title, objective, metrics, priority, owner_id, sponsor_id |
| `epics` | project_id, initiative_id, key, title, target, owner_id, priority, release, team_id |
| `stories` | project_id, epic_id, key, title, as/want/so, ac, priority, assignee_id |
| `tasks` | project_id, story_id, key, title, assignee_id, status, points, due, in_sprint, est_h, log_h, blocked |
| `milestones` | project_id, title, due, done, owner_id |
| `raid` | project_id, type (R/A/I/D), title, owner_id, likelihood, impact, severity, due, status |
| `raci` | project_id, activity, roles {person_id: 'R'/'A'/'C'/'I'} |
| `meetings` | type, project_id, date, time, dur, title |
| `updates` | project_id, date, rag, note |
| `reports` | (empty in the sample) |
| `systems`, `access` | access: person_id, project_id, system_id, level, status, since |
| `sections` | project_id, name, ord (Staffing role groups) |
| `approvals` | kind, project_id, title, detail, status |
| `links` | a, b (`type|id`), type (relates/blocks) |
| `tickets` | key (SUP-n), kind, title, area, status, sev, reporter_id, assignee_id, votes, tags |
| `releases` | ver, date, title, items (Support patch notes) |
| `dms` | from, to, at, text, kind, ref, read (Messages) |
| `todos` | owner, text, due, done |

Work items (initiatives, epics, stories, tasks) also share: desc, deps, labels,
dor, dod, chk, comments, files, reviewer_id, reporter_id.

Status codes: `rag` is `R` off track, `A` at risk, `G` on track, `P` planning,
`D` delivered/done, `X` archived. Badges are `DCC/app/status/<name>.png`.

Dates are `YYYY-MM-DD` strings. On load, every field listed in `DATEF` is
shifted by the days since the data was last saved, so the demo never goes stale.

### Storage keys

| Key | Holds |
|-----|-------|
| `dcc-v10` | the full `S` for the main demo, as `{on: date, data: S}` |
| `dcc-v10-one` | the same for the one-project demo (`?demo=one`) |
| `dcc-pref`, `dcc-pref-one` | UI preferences (sidebar, theme, columns) |

Changing `KEY` throws away every visitor's saved edits and reseeds. Only Claude
changes it, and only on purpose. Adding a field should use a one-time fix
(`if(!S.flag){...}`) instead.

### Known contract gaps (Claude to fix, see section 6)

- `TABLES` lists 18 collections, but the app also stores `links`, `tickets`,
  `releases`, `dms`, `todos` and flags (`blseed`, `archSeed`, `phaseFix`). The
  dormant database adapter and the JSON import only know the 18.
- Many edits go through `put()`/`del()` (database-ready); the rest
  change `S` directly and call `Local.save()`, `wput`, `ivPut`, `supPut` or
  `tdSave`. Those would not reach a future database.

### URLs (routes)

`#home`, `#portfolio`, `#meetings`, `#board`, `#work`, `#people`, `#staff`,
`#raci`, `#raid`, `#access`, `#notes`, `#reports`, `#backlog`, `#support`,
`#messages`, `#todo`, `#needs`, `#archive`; `#project-<id>`, `#person-<id>`,
and work items as `#<project-slug>/<key>`. `?demo=one` selects the
one-project demo. The landing page and old links rely on these: do not rename
them without updating `DCC/index.html` and `404.html`.

## 6. Plan: separate rendering from logic, step by step

No framework, no build step, no rewrite. Each step is its own pull request,
must leave the app looking and behaving exactly the same, and needs Cody's yes.

1. **Agree the boundary (this document).** No code changes.
2. **Split the file (one coordinated pull request, Claude).** Move code out of
   `index.html` without changing it:
   - `app/styles.css` (ChatGPT owns)
   - `app/js/data.js`: `TABLES`, seed data, one-time fixes (Claude)
   - `app/js/store.js`: storage, `put`/`del`, keys (Claude)
   - `app/js/rules.js`: derived numbers and rules (Claude)
   - `app/js/views/*.js`: one file per screen (ChatGPT)
   - `app/js/app.js`: router, `render`, events (shared)
   Plain `<script>` files sharing one `DCC` namespace, loaded in order. Checked
   by comparing screenshots of every screen and `DCC.S` before and after.
   ChatGPT pauses `DCC/app/` changes for this one pull request.
3. **Collapse the wrappers.** Fold each round's `render` wrapper and duplicate
   definition into one current version, file by file, so the code that runs is
   the code you read.
4. **One way to change data.** Add `DCC.actions` (for example
   `actions.moveTask(id, status)`) and route every edit through it, so views
   never write to `S`. This is what makes a real database possible later.
5. **Fix the contract gaps** in section 5 (full `TABLES`, a schema version,
   an up-to-date `schema.sql`) before any database work.
6. **Database, login and API: only if Cody asks (v2).**

## 7. Branches, pull requests and staging

**Production is `main`.** GitHub Pages publishes `main` to codyboillot.com
about a minute after every push or merge (the `pages-build-deployment`
workflow). There is no staging environment. Anything that lands on `main` is
live.

Rules:

1. **Never push to `main`.** Every change goes through a pull request that Cody
   merges after he has seen it.
2. Branch names: `chatgpt/<topic>` for ChatGPT, `claude/<topic>` for Claude.
   Branch from the latest `main`. Never push to, rebase or force-push the other
   agent's branch.
3. Small pull requests: one screen or one concern each. Title starts with
   `DCC:`.
4. Every pull request that changes what you see includes desktop (1440 px wide)
   and phone (390 px) screenshots, so Cody can approve from the PR alone.
5. Before opening, merge the latest `main` into your branch and check the app
   still loads with no console errors, Reset still works, and `?demo=one` still
   works.
6. Until step 2 of section 6 is merged, only one open pull request at a time
   may change `DCC/app/index.html`. Claim it under **Current work** before
   starting; the other side waits or works on another file.
7. After a merge, the other side merges `main` into its open branch before
   continuing.
8. Landing page copy and screenshots (`DCC/index.html`, `DCC/shots/`) should be
   refreshed when an app change makes them wrong.

**Previewing before merge.** Until a preview service is set up, check a branch
locally with `npx --yes serve -l 8080 .` from the repository root and open
`http://localhost:8080/DCC/app/`. Recommended: connect the repository to
Vercel (Cody already has an account) for automatic preview links on every pull
request, with GitHub Pages staying the production host.

## 8. Things that could reach production by accident

- A direct push to `main` by any agent or tool goes live with no review.
  Recommended: a branch rule on `main` that requires a pull request.
- Merging a stale branch can undo newer work. Example: open PR #32
  (`add-delivery-course`, from 7 December) is far behind `main` and would
  delete about 4,350 lines from newer pages if merged as is.
- `KingsHammer/` is generated from another repository; do not edit it here.
- Changing `KEY` or the shape of saved data wipes visitors' saved demo edits.
- Everything committed is public on the site, including Markdown files like
  this one.

## 9. Current work

| Who | Branch / PR | Scope | Touches `DCC/app/index.html`? | Status |
|-----|-------------|-------|------|--------|
| ChatGPT | (to be added) | Redesign mockups: Home, Project Overview, Needs You, RAID | not yet | Mockups done, not in the repo |
| Claude | `claude/project-thread-psv20z` | This document | no | Awaiting Cody's review |
