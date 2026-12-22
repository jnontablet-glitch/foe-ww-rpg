# Wasteland West Text RPG · 006 Phase A

Synthetic headless checkpoint for WWTRPG-007. No PnP mechanics, playable client, public deployment or release. The repo is local. 02 owns the scoped implementation. Main is the clean foundation and task/006-phase-a is the review branch. 06 independently checks the branch, 01 records acceptance. 04 and 05 have examples only.

## Repeat from the QA archive

Extract the zip, enter its directory and run the following in Bash with Git, Node 24.24.0 and npm 11.21.3. The package lock pins TypeScript 5.9.3, Node types 24.10.1 and Zod 4.1.12. npm needs registry access or a warm cache. No TypeScript loader, browser or global compiler is required.

```sh
sha256sum -c SHA256SUMS
git clone -b task/006-phase-a wwtrpg.bundle review
cd review
git bundle verify ../wwtrpg.bundle
git rev-parse HEAD
git diff --stat origin/main..HEAD
npm ci
npm run validate
npm run typecheck
npm test
npm run build
node apps/headless/index.ts trace > ../observed.json
node dist/apps/headless/index.js trace > ../compiled.json
cmp ../observed.json ../compiled.json
cmp ../observed.json ../evidence/run1/trace.json
git status --porcelain
```

A clone has a local origin pointing at the bundle. No hosted origin exists. The archive also contains a plain source snapshot for inspection. In a checkout, run the deliberate failure separately.

```sh
npm run validate -- tests/missing-guard.json
```

Expect exit 1, missing-reference on depot:watch.template. Normal validation compares all seven generated files to their typed sources. Run npm run fixtures only to deliberately regenerate tracked examples. TypeScript emits JavaScript under dist and the build runs its validator. Vite, worker, browser forms and IndexedDB belong to Phase B. No browser command or browser pass exists yet.

## Contract guide

- **packages/contracts** owns versioned wire shapes. The package schema in docs/module.schema.json describes structural input. Always call packages/content for semantic checks. Keys use package:record, mutable cargo uses instance/campaign/package:record. Current loader supports one synthetic depot plus explicit manifest pins. Extra dependencies are metadata only. Cross-pack record resolution and multi-module installation are outside this proof.
- **packages/content** owns inspect, load and Catalog. A catalog contains one validated public module. install replaces only after successful parsing. read returns an isolated copy. Diagnostic paths are record-relative for semantic errors and root-relative for structural errors or duplicate array members. Links name source ID, field, destination ID and required kind. A room reference is scoped to its site. Only walk-only is supported. Each room is one traversable node and stair edges are bidirectional. Unknown profiles are rejected as unsupported. No inference about flying, actual distance or blocked doors.
- **packages/authoring** owns typed drafts. Save incomplete links while editing. Invalid structures cannot be saved. Editing preserves record identity. Public export drops draft metadata. Publishing a different real revision would require a new version. No release management here. A preview stays pinned on edits. Check stale() before continuing, explicitly call preview again to adopt new content. reset restores the original preview.
- **packages/core** owns synthetic intents, resolution and Preview. The Preview wrapper validates a module before calling the pure engine. Only the player and a rival may submit synthetic evidence of delivery or destruction. No real NPC scheduler, reward amount or skill check. A command ID is unique per campaign. Duplicate, stale, out-of-session, unknown-target and terminal-cargo requests are rejected. Only accepted actions append to ordered events. No clock or RNG draws in Phase A. Snapshot replay checks the exact native JSON serialization of state, including key order. It is a local test format, not a migration or trust mechanism.
- **packages/adapters** supplies MemoryStore for a disposable sentinel. write(snapshot, expectedRevision, abort) supports injected aborts, head checks and one previous generation. The editor has no access to the sentinel. No browser durability claims.
- **packages/view** returns an allowlisted demo projection. **apps/headless** builds the fixture and emits full debug snapshots. Never expose the runner or its trace through player controls.
- **tests/depot.test.ts** contains developer tests, including the mutations used for A3. **content/modules** contains the synthetic package and its sole installed dependency manifest. No accepted rule file is replaced by the synthetic base.

## 04 · View and action example

Use docs/visible.json and docs/intent.json. Position z identifies the fixture level. Draw the lower entry and upper landing linked by stairs. Only the public dispatcher and the player's own action log are returned. The named shipment target is part of the known objective. A rival may complete that objective without appearing in the log. Hidden guard and decoy records are excluded. Treat accepted revision 1 as a signal to refresh the view. A repeated command returns accepted false, reason duplicate, revision 1. This is a fixed visibility policy, not a perception algorithm.

## 05 · Authoring example

Run this from the source root or inspect apps/headless/depot.ts for all create/add/edit operations.

```sh
node --input-type=module <<'JS'
import {depot} from './apps/headless/depot.ts'
import * as kit from './packages/authoring/index.ts'
import {Catalog} from './packages/content/index.ts'
const d=depot()
kit.edit(d,'npc','depot:dispatch',r=>{r.name='Night shift'})
console.log(kit.search(d,'night'),kit.validate(d))
const pack=kit.publish(kit.reopenDraft(kit.saveDraft(d)))
const installed=new Catalog().install(JSON.parse(JSON.stringify(pack)))
console.log(installed.links)
const {session,stale}=kit.preview(d,'example',6006)
console.log(session.snapshot().state,stale())
JS
```

## 06 · Oracles and inputs

The evidence uses depot 0.1.0, synthetic-base 1.0.0 and seed 6006. Sentinel uses seed 8. Compare complete JSON with no field exclusions. Each branch starts at demo revision 0. Named cargo and decoy share a display name. Only depot:cargo changes the job. Delivery puts one instance in depot:town. Player earns a single job claim, rival earns no player claim. Destruction leaves a tombstone and fails the job. Decoy delivery leaves named cargo upstairs and job open. Replaying a terminal action cannot add a claim. Inspect tests for independent inputs and trace.json for the exact before, intent, after and repeat. Use a separate clone for QA.

Source links for the checkpoint follow.

- [Register](https://docs.google.com/document/d/19HdzKWEg61Oj9nzeCfHoZQdHZjFxAdl2jDpSUCTEA9I/edit), [GDD v0.1](https://docs.google.com/document/d/1Hx7PtbkdvAqnRkpn6L-eLSioL5UMxmoawKEUMvh9_iw/edit), [Handbook](https://docs.google.com/document/d/1lqnvtTFPCK5reZjFBqPjTkbwO0tPMTPolDEKWxYwI2c/edit)
- [006 packet](https://chatgpt.com/library?file_id=libfile_60f2087d9a8481919a93dbd09c5056fe&account_id=personal), [001 v0.5](https://chatgpt.com/library?file_id=libfile_484f6515a26c81918eb41dbabb589a06&account_id=personal), [003 v0.1](https://chatgpt.com/library?file_id=libfile_3ebd32d07be081918a04ff83cc0170a9&account_id=personal)
- Phase B only — [002 v0.3 report](https://chatgpt.com/library?file_id=libfile_95931f79f9988191a95b40d40c984f3d&account_id=personal), [records](https://chatgpt.com/library?file_id=libfile_2756bf9a02248191b00a4c028322b17c&account_id=personal), [schema](https://chatgpt.com/library?file_id=libfile_7a712d32d6cc8191b8b5036cdcb46132&account_id=personal), [checker](https://chatgpt.com/library?file_id=libfile_81585f22e8fc8191850b177f32c4240e&account_id=personal). Accepted for the bounded Stride, Pick a Lock and raw Agility 14/15 checks. RulesPort stays pending until 01 accepts Phase A. No rule or browser case is claimed here.
