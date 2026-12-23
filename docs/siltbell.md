# WWTRPG-005 · Before the Second Bell

Noncanonical test outline. At Siltbell Water Exchange, ponies queue with empty cans under a cracked bell. One strike opens the taps. Two tell the queue to go home. Short Measure keeps the cistern ledger and has spotted a discrepancy between water pumped and water sold.

> “See that little punch mark under the number? Keep it at the bottom. Last crew brought me a six.”

Recover the brass meter drum from the gauge landing of No. 9 Backwash House and return it to the Exchange. The winch landing holds an identical-looking spare. A filter crab has made a nest in a split strainer. The line, bell and ledger are writing notes only. There is no time limit, dialogue, inspection action, water economy or combat behavior. Names, links, coordinates, spawns and quest conditions are data. The town links to the site through quest receiver, cargo and shipment site. No travel edge exists between maps.

## Seed plans

Use 43 for review. It requires a descent between the two climbs. Install one variant at a time. All share the same eight definition IDs. Versions distinguish alternate fixtures, with no save migration implied.

| Seed | Version | Walk from intake to gauge | Filter crab |
|---|---|---|---|
| 42 | 0.1.0 | Direct stair only | Gauge |
| 43 | 0.1.1 | Winch, sump, gauge | Sump |
| 44 | 0.1.2 | Direct or via winch and sump | Winch |

The fixed two-level square uses z=0 for intake and sump, z=1 for gauge and winch. Each stair joins neighboring coordinates at different elevations. Only explicit stairs confer bidirectional reachability. Positions confer no adjacent movement. The generator selects one of three plans by seed modulo three, with a closed seed list to prevent version collisions. It runs only during authoring. The recipe records normalized SHA-256 values, all reachable rooms, stairs and placement. Runtime preview seed 6006 is independent.

## Reproduction

From the task branch root use the Phase B README toolchain and run the following.

~~~sh
npm ci
node content/modules/siltbell/generate.ts
git diff --exit-code -- content/modules/siltbell
npm run check:rules
npm run validate
npm run typecheck
npm test
npm run build
npm run test:e2e
node tests/siltbell-browser.mjs
~~~

For manual review open the built campaign page via npm run preview. Under Module check import a single JSON from content/modules/siltbell/public. Try Deliver, Reset, Rival delivers, Reset, Destroy. The separate campaign remains the depot. The browser editor has fixed depot slots. Use the shared typed library for Siltbell private drafts. Keep private and recipe files out of runtime imports.

## Checks and observations

- W1–W3. Each package uses schema 1, engine 006-A, synthetic-base 1.0.0. Eight records resolve eight links. All four rooms reachable for each plan. Repeated exports match saved bytes. Original depot traces match Phase B.
- W4. In each trial delivery of siltbell:nine to siltbell:yard completes siltbell:second-bell. Player delivery grants one claim, rival delivery zero. Destruction fails with zero claims. Delivering siltbell:six leaves status open and the real drum at the gauge. All twelve cases survived preview-1 JSON reload and replay, with the idle session unchanged. A second action on the same terminal parcel was rejected. The decoy is exercised through the API because the browser auto-targets the quest object.
- W5. Each draft-1 reopens with its private notes and selection. Public reimport reproduces the module. A fresh catalog rejects missing base and isolated gauge, retaining the previous valid installation. The diagnostic is siltbell:pump / stairs / walk-unreachable. Removing every stair that reaches gauge reproduces it.
- W6. See recipe.json and checkpoint evidence for exact pins, digests, observed state, test counts and browser results. Snapshot persistence covers disposable previews only. The accepted synthetic resolver routes delivery to the configured receiver automatically. No arbitrary destination choice, general traversal or runtime generation was tested.
