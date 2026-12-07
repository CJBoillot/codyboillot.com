# codyboillot.com

A personal site for Cody J. Boillot. The home page is one self-contained `index.html`
(HTML + embedded CSS + a few lines of vanilla JS). No build step, no dependencies.

`/SkillTrainer` is a separate app on the same site: a skill-tree training engine.
See [SkillTrainer](#skilltrainer) below.

## Files

| File | Purpose |
|------|---------|
| `index.html` | The home page. Projects and Games are compact card grids; each card links to a detail page. Still uses its own embedded CSS, plus `assets/tiles.css` for the cards. |
| `projects/` | `projects/index.html` lists the projects; `projects/<name>/` holds each full write-up (LoPro, PMP Rapid-Fire, SkillTrainer, CoEngine). |
| `assets/site.css` | Shared styles for the detail and hub pages (a copy of the home page's CSS plus page extras). Update it when the home page's styles change. |
| `assets/tiles.css` | The card-grid styles used by the home page and the `/games` and `/projects` hubs. |
| `assets/projects/` | Covers and screenshots for the project pages. |
| `404.html` | Site-wide not-found page. Also redirects wrong-case URLs to `/DCC/`, `/SkillTrainer/`, `/ClickToConquer/`, `/FactoryAFK/`, `/BattlePass/`, `/Scoreboard/` and `/games/`. |
| `assets/headshot.jpg` | The portrait on the hero. Falls back to a "CB" monogram if missing. |
| `assets/favicon.svg` | Browser tab icon, used by both the home page and SkillTrainer. |
| `resume.pdf` | Backs the résumé button. |
| `games/` | `games/index.html` lists the games (codyboillot.com/games); `games/<name>/` holds each full write-up with screenshots. Card text lives in both the home page and the hubs; update both when a card changes. |
| `SkillTrainer/` | The training-engine demo. |
| `DCC/` | Delivery Command Center (DCC), a demo internal web app for a delivery manager running six projects at once: a calm Home (what needs you, next ceremonies), Portfolio with EVM, Ceremonies calendar, Boards, Team allocation, RACI, RAID and Meeting notes. `DCC/index.html` is a landing page (what DCC is, the problem, features, a short screenshot tour, demo notes) with "Enter the demo" buttons into `DCC/app/`. The app itself is `DCC/app/index.html` plus `DCC/app/status/` (status badge images it loads by relative path), both copied unchanged from the DCC project; re-copy them there when DCC changes. Old deep links such as `/DCC/#board` are forwarded to `/DCC/app/#board`. Landing screenshots live in `DCC/shots/`. Fictional sample data dated relative to today; edits save to localStorage only, with a Reset button. No database and no LLM API: Meeting notes copies a prompt for the visitor's own LLM. `app/config.js` is an intentional empty placeholder (it stops a 404 for the optional v2 database hook). It is the site's featured item: the highlighted link in every page's top menu (`.nav-hl`), the "New" promo in the home hero, the first Projects tile (cover `assets/projects/dcc-cover.webp`; no detail page yet) and Other links. |
| `DeliveryCourse/` | Delivery Management for Data & AI: a 14-session course in three parts (consulting delivery and the data stack, AI implementation, delivering AI and interview readiness). `index.html` is the page and engine (hash routes `#/` and `#/s/<n>`); `course-data.js` holds the content, one entry per session. A session with `read` and `quiz` is playable (Read, Apply, Say it out loud, Quiz); the rest show goal and topics until written. Progress and quiz scores save to localStorage only (`delivery-course-v1`); there is no sign-in, database or public score. Sessions are undated so a reader can start any time. Shown as the second Projects tile on the home page and `/projects` (cover `assets/projects/course-cover.webp`; no detail page). |
| `PMP/` | PMP Rapid-Fire, a PMP 2026 study app: themed 20-card flashcard sets, exam-style quizzes, scenario practice and progress tracking. Plain HTML/JS; optional Google sign-in syncs progress to Firestore (Firebase project `pmp-rapid-fire`, data at `users/{uid}/pmp/state` and `users/{uid}/quizzes/{id}`). |
| `HowILead/` | The interactive "How I lead" wheel (people, process, product), shown on the Leadership page as "My Personality". One self-contained `index.html`. |
| `MySprint/` | "My Sprint": an interactive two-week sprint inside a six-sprint PI. Click a ceremony for how it is run, how it goes wrong, and what changed with AI; Sprint 6 adds a PI dependency board. One self-contained `index.html`. |
| `leadership/` | The Leadership section: four cards (My Personality, My Training, My Sprint, My Coaching) linking to `HowILead/`, `rubric/`, `MySprint/` and `AISprint/`, with screenshots in `assets/leadership/`. The home page shows a short teaser that links here. |
| `BuildYours/` | "Build Your Profile Site" (no longer featured in the top menu or hero; linked from Other links): a one-minute landing page (why it matters, what it costs, how it works) linking to `BuildYours/start/`, the guided tutorial, and `BuildYours/domain/`, a bonus walkthrough for a custom domain with a name availability checker (`BuildYours/domaincheck.js`, which asks Verisign's public RDAP service for .com and .net: 200 = taken, 404 = not registered; also used for a quick check on tutorial page 1). The tutorial is 13 pages in 5 parts (page 1 is setup: name, role, AI, build path, tools); every page has the same three zones: Fill in (top), Learn (Under the hood, coach's note, why it matters, common mistake) and Copy and go (a prompt built from the fields above). Copying marks the page done. Page 5 and the finish screen show a live preview of the reader's site built in the browser with no AI or API (`makeSite()`), with light/dark palettes, a contrast check and an index.html download. State saves to localStorage (`by-v2`, `v: 4`; older 16-step and 12-page progress is mapped to the new pages). Prices carry a "Prices as of November 2026" note and should be re-checked when updated. `BuildYours/sample/` is an example site for a made-up candidate. |
| `assets/viewmode.js` | Adds a "back to Leadership" link and a Desktop / Mobile switch to the four Leadership sub pages. Mobile loads the same page in a phone-width frame; the switch is hidden on phones. |
| `AISprint/` | Coaching the AI-First Sprint, a demo of a scenario-based Agile coaching course. One self-contained `index.html`; only Module 3 (Story Pointing) is playable. Progress saves to localStorage. Shown on the Leadership page as "My Coaching" and linked from the Sprint Planning panel of `MySprint/`. |
| `ClickToConquer/` | Click to Conquer, an idle survival-crafting game (Firebase cloud saves). |
| `BattlePass/` | Battle Pass: MTX (Maximum Transaction eXtraction), a satirical idle game about live-service monetization. Copied from its own project. `cloud.js` + `cloud-config.js` add Google sign-in and Firestore saves (Firebase project `battlepass-mtx`). |
| `FactoryAFK/` | Factory A.F.K., an idle factory game. Built from one game file; `cloud.js` + `cloud-config.js` add Google sign-in and Firestore saves (Firebase project `factory-afk`). |
| `Singularity/` | Singularity, an idle game about a rogue AI taking over the galaxy. One self-contained `index.html`; Google sign-in and Firestore saves are built in (Firebase project `singularity-afk`, saves at `users/{uid}/games/singularity`). |
| `DuoPlanner/` | WoW Forever PvP Planner: grades all 406 two-spec duos and 28 solo specs, with role/spec filters, save-and-export, and a races/racials sheet. One self-contained `index.html`, regenerated from a build script (data in a spreadsheet + JSON). |
| `rubric/` | "What I look for in engineers in the AI age": the associate developer six-month rubric as a filterable page (by check-in month and level). One `index.html` using `assets/site.css`; the criteria text comes from `downloads/Associate_Developer_6_Month_Rubric.xlsx`, which the page also offers as a download. Linked from the Leadership page (My Training) and Other links. |
| `Scoreboard/` | Game Night Scoreboard: score keeper for 1 to 12 players with a stopwatch/countdown clock and a hold-to-buzz buzzer. One self-contained `index.html`; scores and clock save to localStorage only. Linked from the home page's Other links. |
| `downloads/` | Files served from the site, e.g. the resume. Cozy Zone Compendium (formerly Cozy Zone Collector) is not hosted here; its card on the home page and `/games` links to CurseForge. |
| `CNAME` | Tells GitHub Pages to serve `codyboillot.com`. |
| `.nojekyll` | Tells GitHub Pages to serve files as-is. |

## Preview locally

SkillTrainer uses native ES modules, which browsers refuse to load over `file://`.
Serve the folder over HTTP rather than double-clicking:

```powershell
npx --yes serve -l 8080 .
```

Then open <http://localhost:8080>. The home page alone still works from `file://`.

## SkillTrainer

A training engine modeled on the pre-NGE Star Wars Galaxies skill window.

The catalogue is three levels deep, all on one page:

```
Software Engineering        section
  └─ AWS                    sub-section
       └─ AWS Lambda        skill tree
            └─ Authoring    category (column)
                 └─ II      module (tier)
```

Sections are collapsed by default and expand in place. There is no per-section page: big
section cards spent a lot of vertical space to show a name and a count, then charged a
navigation to see what was inside. Old `#/s/<id>` links still work and open that section.

A sub-section with a **blank name** is meaningful, not a placeholder: its trees sit directly
under the section with no heading, which is what a section with no sub-divisions looks like.

A tree has a Novice module, 2 to 6 **categories** (columns), and a Master module.

### Nothing is locked; completion is what's ordered

Every module is readable at any time, in any order. Read ahead, skim the whole tree, jump
to whatever you need today. There is no gate on content.

What is ordered is **completion**. A module turns green only when its quiz is passed, and
its quiz can only be attempted once the module below it is green. So the tree stays
browsable while the credential stays earned. Boxes read:

| Outline | State | Meaning |
|---|---|---|
| neutral | pending | Readable now. The quiz opens once the tier below is green. |
| **orange** | available | The quiz can be taken. |
| **green** | complete | Quiz passed. |

The order is: Novice, then tier I of any category, then each tier needs the one below it,
and Master needs tier IV of every category. The "ignore prerequisites" toggle in the top
bar bypasses the ordering, which is how you test a quiz halfway up a tree.

### The tier ladder

Every category has exactly **four** tiers, and the four mean the same thing everywhere:

| | Level | Meaning |
|---|---|---|
| **I** | Basic Awareness | You know it exists, what it is for, and when it comes up. |
| **II** | Foundational | You can do it with guidance, and you spot it going wrong. |
| **III** | Skilled | You do it unsupervised and make sound calls in ordinary situations. |
| **IV** | Advanced | You handle the hard cases, set the standard, and teach it. |

The depth is fixed, not configurable. That is the point: it makes "Design III" and
"Risk III" comparable statements about someone's level rather than two unrelated positions
in two unrelated stacks. `TIERS` and `TIER_LEVELS` in `js/schema.js` are the single source.

### Naming

A category names every tier in it, exactly as in the game: `Injection I`, `Injection II`,
`Injection III`, `Injection IV`. That name is **derived** from the column rather than
stored on each module, so renaming a category renames its whole stack and the two can never
drift apart. Category titles are capped at 26 characters so the numeral still fits on a box.

A module's own `title` is its **topic**: what that particular tier covers. It is optional,
and it appears on the module page and in the column rail, never on a lattice box. Novice
and Master have no category, so their `title` is what shows on their box (capped at 32).

### Editing is password-gated

Visitors read; authors edit. The lock in the top bar asks for a password, checked against a
SHA-256 hash in `js/config.js`. The default is **`skilltree`**, and that file explains how
to generate a different one.

**This is not security and does not pretend to be.** The site is static, the hash ships in
the source, and anyone with devtools can bypass it. It stops a visitor idly rewriting the
trees; it protects nothing. The content is public either way. Deep links to the editor
route are gated too, so it is not a UI-only check.

### Saved content

Text, structure and quizzes live in `localStorage`. Uploaded **images, documents and
video** go to **IndexedDB**, which is measured in hundreds of megabytes rather than
localStorage's ~5 MB, and content refers to them as `asset:<id>`.

Exports bundle every referenced file as base64, so a pack is self-contained: export it,
drop it in `content/packs/`, and the images and PDFs travel with it. That does make packs
large, which is the honest cost. "Remove unused files" in the Content menu drops assets
nothing refers to any more.

### YouTube costs you nothing

YouTube blocks render as a **click-to-play facade**: the page shows the thumbnail YouTube
already hosts and only loads the player when someone presses play. YouTube serves both the
image and the video, so no video data comes off this site either way, but an unwatched
video costs one image instead of a whole embedded player. A per-block setting switches to
"thumbnail that links out" if you would rather not embed at all.

### A module is seven fixed sections

Not a free-form list of blocks. Every module has the same shape, and each section
collapses independently (the open/closed choice is remembered):

| Section | Holds |
|---|---|
| **Main Article** | The core prose. Rich text. |
| **Links** | External reading. |
| **Videos** | YouTube, an uploaded file, or any embed URL. |
| **Images** | Diagrams and screenshots. |
| **Docs** | Downloadable documents. |
| **Articles** | Further pieces beyond the main one. |
| **Quiz** | Passing it is what marks the module complete. |

Sections with nothing in them are not rendered, so a module never shows an empty Videos
heading.

### Rich text

Main Article and each Article use a built-in editor: bold, italic, underline,
strikethrough, headings, bulleted and numbered lists, quotes, code blocks, links, three
fonts (sans, serif, mono), four sizes, and **note boxes** in four tones that stand out from
the surrounding prose.

Content is stored as HTML and **sanitised on every render**, not on save. An imported pack
is untrusted input, so the renderer rebuilds it from a tag-and-attribute whitelist:
`<script>`, event handlers, `javascript:` and `data:` URLs, iframes, inline styles, SVG and
forms are all stripped, while the editor's own markup survives a round trip intact.

There is no server and no login. Content lives in `localStorage`; progress does too.

### Installing content

Content is plain JSON, so shipping a course is a commit:

1. Author it in the browser, then **Content → Export** from the top bar.
2. Drop the file into `SkillTrainer/content/packs/`.
3. Add one line to `SkillTrainer/content/manifest.json`.

No code changes. Packs merge in order: a tree whose `id` already exists is replaced, and
sub-sections merge by `id` or by name, so a pack can drop a tree into a sub-section another
pack defined. `security.json` does exactly that, adding its tree to Software Engineering's
Core Practice.

Packs declare a `schemaVersion`. Older ones are migrated on load, so a pack written against
the original block-based model still works: `js/schema.js` holds the migration chain, and
the two packs shipped here are still v1 on disk and migrate to v2 every time they load.
`content/packs/security.json` exists as a worked example of exactly that, and can be
deleted by removing the file and its manifest line.

Media is referenced by URL or repo-relative path (`assets/diagram.png`), which keeps packs
portable and puts real files in git. The editor also accepts small image uploads as data
URIs, but `localStorage` caps at roughly 5 MB, so anything sizeable belongs in the repo.

### Layout

```
SkillTrainer/
  index.html        app shell
  css/              tokens.css (light + dark palettes), app.css
  js/
    schema.js       the content model, limits, and the migration chain
    store.js        state, localStorage, progress, import/export
    assets.js       uploaded files in IndexedDB
    richtext.js     the editor and its HTML sanitiser
    auth.js         the edit-mode password gate
    view-*.js       browse, tree lattice, module reader
    quiz.js         quiz runtime and grading
    editor.js       authoring for every level
  content/          manifest.json + packs/
  assets/           images and downloads referenced by packs
```

### What can be created, edited and deleted

| | Create | Edit | Delete | Notes |
|---|---|---|---|---|
| Section | yes | yes | yes | Deleting keeps its trees |
| Sub-section | yes | yes | yes | Reorder, and move trees between them |
| Tree | yes | yes | yes | Also duplicate, and assign to many sections |
| Category | yes | yes | yes | 2 to 6 per tree; rename cascades to all four tiers |
| Module | — | yes | — | Fixed: four per category, plus Novice and Master |

## Deploy to GitHub Pages

1. Create a new GitHub repo (e.g. `codyboillot.com` or `cody-site`).
2. Push these files to the `main` branch:
   ```powershell
   git init
   git add .
   git commit -m "Launch personal site"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. In the repo: **Settings → Pages → Build and deployment**.
   Set **Source = Deploy from a branch**, **Branch = `main` / `(root)`**, then **Save**.
4. Wait ~1 minute. Your site is live at `https://<your-username>.github.io/<your-repo>/`
   (or directly at your custom domain once DNS is set; see below).

## Custom domain (codyboillot.com)

The `CNAME` file already requests `codyboillot.com`. At your DNS provider, point the domain
at GitHub Pages:

- **Apex domain `codyboillot.com`** → four `A` records:
  ```
  185.199.108.153
  185.199.109.153
  185.199.110.153
  185.199.111.153
  ```
  (Optional, recommended) also add `AAAA` records for IPv6:
  ```
  2606:50c0:8000::153
  2606:50c0:8001::153
  2606:50c0:8002::153
  2606:50c0:8003::153
  ```
- **`www` subdomain** → one `CNAME` record pointing to `<your-username>.github.io`.

Then in **Settings → Pages → Custom domain**, enter `codyboillot.com`, save, and tick
**Enforce HTTPS** once the certificate is issued (can take a few minutes to an hour).

> You currently host on AWS. Switching DNS to the records above will move the live domain to
> GitHub Pages. Leave the AWS site up until the new one resolves, then decommission it.

## Want Vercel instead/later?

This works on Vercel with zero config: import the GitHub repo at vercel.com → Deploy.
Add `codyboillot.com` under the project's **Domains** and follow Vercel's DNS instructions
(you'd use Vercel's records instead of the GitHub ones above; don't point at both).
