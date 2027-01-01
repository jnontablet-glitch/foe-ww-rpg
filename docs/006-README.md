# Wasteland West · 006 Phase B

Technical Lead 02 · Local checkpoint for 06 / WWTRPG-007. Production accepted main at 6541b69bd1ff1ab89f703024d1590fca6021cd08. Review task/006-phase-b. No remote publication, project release or merge of this candidate.

## Try the built example

From the extracted QA archive root, run `python -m http.server 4173 --bind 127.0.0.1 --directory browser` and open http://127.0.0.1:4173/ in a disposable local profile. Use a fresh origin for a new test. Direct file opening will not load the worker. No server-side game data or hosted deployment is involved.

- Campaign · Save the initial East slot, Stride, save again and reload. Pick the lock and finish the round. West is a separate slot with Agility 15. Export is available even before saving. Restore only into the corresponding empty slot. The demo ends after one round. Keep a separate export before changing pages or reopening a slot.
- GM Kit · Open /editor.html. Choose eight slots individually in order or use Add all missing. Select the site, remove the stairs, validate, select the diagnostic, repair and validate. Edit display names, room assignments, linked shipment and private notes. Save and reopen the draft. Start preview, try the three outcomes with resets, then export. Load the module in the campaign page’s Module check to exercise a separate disposable runtime. The editor supports the fixed depot structure and keys only. The campaign proof uses the pinned original module. External modules are never installed into the real save by the editor.

## Independent verification

From a fresh archive extraction use Bash, Git, Node 24.24.0, npm 11.21.3 and Python 3.12 with jsonschema 4.26.0. The lockfile pins TS 5.9.3, Zod 4.1.12, Vite 7.2.2, Playwright 1.56.1 and the Linux Chromium helper 141.0.0. npm ci needs a registry or populated cache. The default browser test uses the pinned Linux x64 Chromium build. Set CHROME_BIN to an existing Chromium executable to override. Do not use a personal browser profile.

```sh
sha256sum -c SHA256SUMS
git clone -b task/006-phase-b wwtrpg.bundle review
cd review
git bundle verify ../wwtrpg.bundle
git rev-parse HEAD
git diff --stat origin/main..HEAD
npm ci
npm run check:rules
npm run validate
npm run typecheck
npm test
npm run build:006
npm run test:006
node apps/headless/index.ts trace > ../observed-A.json
node apps/headless/replay.ts > ../observed-B.json
node dist/apps/headless/replay.js > ../compiled-B.json
cmp ../compiled-B.json ../observed-B.json
cmp ../observed-A.json ../evidence/run1/trace-A.json
cmp ../observed-B.json ../evidence/run1/trace-B.json
git status --porcelain
```

Run `npm run validate -- tests/missing-guard.json` separately. Expect exit 1 and depot:watch.template. The browser tests start a local ephemeral preview server, use two disposable contexts, and write PNGs plus browser.json under dist/observed or EVIDENCE_DIR. For manual use after build, run npm run preview. The plain source copy in the archive has the same content as the task tip. The bundle also preserves local history. docs/phase-a.md is historical only. Use this README for current commands.

## Integration contracts

- 02 owns these implementation contracts. 06 independently verifies the exact tip. 01 controls disposition and handoff to 04 and 05. No specialist implementation is assigned here.
- 04 · packages/runtime/index.ts exports Character, Save, Request, PlayerView, start, request, step, project and restore. Import one character at initialization with start(campaign, definition, seed). Only one actor slot exists in this fixture. Inspect docs/encounter.json for a real filtered projection, request and result. Use the projection only. The authoritative worker accepts an operation, current slot and revision, constructs the actual typed intent and returns a full projection on success. On stale storage writes reload explicitly. No incremental patches are applied. needsRefresh is the consumer gap check for a future delta stream. The map has explicit sample landing heights in feet, independent of ordinal floors. Corridor x/y are five-foot cell indices. The sample landing pair illustrates a separate connector with no traversal cost assigned. The existing module graph uses ordinal floor labels for topology only. No vertical travel or line-of-sight rule is inferred.
- 05 · content/modules/depot.json plus base.json are the approved synthetic content proof. docs/module.schema.json is structural. Use packages/content.inspect or load for reference types, dependencies, issue paths and walk-only reachability. packages/authoring provides create/add/edit/search, draft save/reopen, publish/importPublic and preview. See apps/headless/depot.ts and docs/phase-a.md §05. Both browser pages call the same validated loader and Preview. A published package contains no private notes. The editor only edits disposable projects. Open previews are in memory, draft storage uses drafts/depot. The single draft slot overwrites on explicit save.
- 06 · tests/runtime.test.ts covers the B6.1–5 fixtures and tests/browser.mjs drives B7.1–5. The entry apps/headless/replay.ts compares controlled face 7 and a separate genuine seeded branch (20261222). In each, branches[0] continues without reload and branches[1] restores the exact midpoint. Each next value is a nonmutating observation. Byte comparisons retain ordering, clock, RNG, map, quest state and pins. The older trace-A is the synthetic shipment oracle. No forced face in the browser. Browser and default headless seed 6006 is distinct from the explicit QA vector.

## Proof boundaries and sources

The accepted 002 v0.3 files are copied intact under content/rules. Their historical review field is preserved. The [Production Register](https://docs.google.com/document/d/19HdzKWEg61Oj9nzeCfHoZQdHZjFxAdl2jDpSUCTEA9I/edit) records the bounded acceptance. See the supplied Depot Rules report for source links and paragraphs. docs/phase-a.md lists packet and design references.

| Input | Where it applies |
|---|---|
| ww:grid, ww:plan, rulings.stride | 5 ft unit, 2 by 2 per plan square, one action up to 30 ft in the straight corridor |
| rulings.abilities, Player Core r63694 ¶21 and ¶3264–3279 | Seven raw values, isolated modifier changes, first Agility threshold only. Accepted demo import admits Agility 14/15. Capacity uses rulings.leadership including the leader. |
| ww:scout, ww:security, ww:pick, ww:lock, ww:opening | Known occupied door at DC 15 + 1. Tool adds 5 to the fixture’s +4. No opening or trap draws. |
| rulings.pick, rulings.check, rulings.encounter | Two actions, four degrees, natural shifts. Finish explicitly passes leftover actions and the scout turn, adding six seconds once. No Dungeon Turn. |

The RNG uses unsigned 32-bit state, next word = (1664525 × word + 1013904223) modulo 2³², face = 1 + floor(20 × word / 2³²). Controlled faces bypass the RNG. The post-draw abort seam discards staged state. Full tool breakage is unresolved. A critical failure is classified but its action is blocked without changing state. Other failed attempts cost actions. No diagonal movement, general turn economy, combat AI, trap generation, DP-6, Field Command or general score table expansion.

The player worker serializes actions. IndexedDB west-006-b stores heads, saves, people and drafts. One transaction checks the expected prior revision and updates the head, immutable character record and generation, retaining one previous generation. The test abort occurs after the head write succeeds but before commit. Recovery from a corrupt committed disk, physical power loss and quota exhaustion remain untested. Restore validates by replay from the pinned fixed initial state. It accepts this writer’s JSON ordering only. Exports carry full state for local use, not authentication guarantees. Hidden data is excluded from normal projections, not from an explicitly exported save. The GMK is a separate app with no live-save controls. No hosted link, Firefox, mobile, native app, public sharing or full perception certification.
