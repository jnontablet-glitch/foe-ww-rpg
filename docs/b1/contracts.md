# Last Dispatch · B1 consumer contracts v1

02 Technical Lead · 22 December 2026 · Candidate for independent QA

Use the exact accepted B1 tip when Production releases B2. This document describes the bounded engine and the disposable verification harness. It grants no assignment or deployment authority. Legacy builds use the original Vite entry points.

## 05 · Content

The public module API is in packages/local/publication.ts. The closed structural profile in packages/local/profile.json specifies every required public field. It describes one published adventure shape. The static profile fixes identity, actor revision, raw scores, capacity, custody, place, bidirectional graph, authorization, quote and S1 rules. There is one primary per 600 seconds and one 20-cap reservation. No injected actions, hidden draft fields, appearance-based matching or external dependencies. A profile match includes every edge in both directions. This validator cannot validate arbitrary worlds.

From a TypeScript script in the repository root, the following produces a candidate for editorial review.

```ts
import {writeFileSync} from 'node:fs'
import {template, publish, load} from './packages/local/publication.ts'
const catalog: Record<string,string> = {}
for (const exact of [false,true]) {
  const key = exact ? 'exact' : 'standard'
  const draft = template(exact)
  draft.quest.request = 'Please bring me the dispatch pouch with the red wax seal from the sorting annex.'
  const {bytes,pin} = await publish(draft)
  catalog[key] = pin
  await load(bytes,catalog)
  writeFileSync(key+'.json',bytes)
}
writeFileSync('catalog.json',JSON.stringify(catalog,null,2))
```

The only variable narrative field in v1 is quest.request, plain text of 1–500 characters without control characters or angle brackets. Retain the red wax seal cue. Use textContent. Other changes require coordinated review. Variants have distinct versions 0.2.0 and 0.2.0-qa.exact with issuer funds 40 and 20 respectively. Test-only pins are in tests/b1/catalog.json. Submit final published bytes and digest pair for review before integration. The trusted build supplies the approved catalog. Never take an allowlist from the selected file. A single campaign binds one artifact by exact canonical UTF-8 bytes with sorted keys and no terminal newline. An unknown digest, version or extra field fails closed. Keep support for any accepted older pins in a separately approved compatibility plan.

N27–30 are separate rejected test copies under tests/b1/fixtures. Submit equivalent negative copies for final artifacts. Input field paths distinguish funding, crossing, duplicate item and capacity. The public screen must use safe messages. No runtime selector for the invalid copies.

## 04 · Interface

Use a dedicated module worker as shown in tests/b1/worker.ts. Bind the trusted catalog once. See tests/b1/client.ts for correlation. Validate both directions using packages/local/contracts.ts. Example inside a worker or adapter test, with bytes and catalog from the same reviewed build:

```ts
import {createSession} from './packages/local/session.ts'
import {request, response} from './packages/local/contracts.ts'
import {command} from './packages/local/engine.ts'
const dispatch = createSession(catalog)
const send = async (body:unknown) => response.parse(await dispatch(
  request.parse({format:'local-request-1', id:crypto.randomUUID(), body})))
const started = await send({op:'start',bytes})
const view = started.view!
const accept = view.actions.find(x=>x.verb==='accept')!
const intent = command(view,accept)
const accepted = await send({op:'act',intent})
if (accepted.result?.status==='ok') await send({op:'save',campaign:view.campaign})
```

Start only on explicit confirmation of the single Brass Key definition. Start and import create revision heads in IndexedDB. Retain the campaign UUID for load. A separate session instance represents a separate writer. Confirm switching away from unsaved progress. An inspect, save or export request requires campaign. Load takes campaign and optional previous. Import takes data. Export returns a privileged local-save-1 file for explicit user transfer. Never render raw saves, fixtures, private events or engine state in the ordinary view. Save files contain simulation facts and are not secret or authenticated against their owner.

Each call returns local-response-1 with request id and selected saved revision head. On success inspect view, result or data according to operation. A malformed envelope is invalid, a failed compare-and-swap or colliding import is conflict, and a database abort is storage. A failed save preserves live progress. Offer export or explicit reload. Load previous:true for recovery, inspect, then explicitly save to promote. A successful load replaces the selected session. Validate campaign, pins, identity, replay and every snapshot field before accepting. No automatic fallback or migration.

For act, read the nested local-result-1 status even when the outer transport status is ok. Send local-intent-1 with a fresh UUID command, actor, campaign, expected revision and one allowed action. Use the exact same intent for a transport retry. An exact replay returns retry with original committedRevision and the current view. A changed envelope on the same command conflicts. A new command against an old revision is stale. Other failures are invalid. Refresh view and clear obsolete selection. Never retry a changed action automatically.

Use only local-view-1.actions for pointer and shortcut controls. Walk paths list every x after the origin along y=z=0. Offer intermediate stops. Other actions are accept, open, take, close and deliver. Close is its own counter operation. A door is visible at its adjacent endpoints. Item marks appear at x12 and on held inventory. A returned handle may be used only while its action remains available. The known job description and reward are visible from the opening. The player receives completion and payment through receipt and caps. The view excludes eligibility and internal identities. For QA only, N6 targets A from the authenticated headless binding and N12 reuses B seen at W4.

## 02 and 06 · Persistence and evidence

Campaign-scoped UUIDs map the fixed role keys A, B, actor, clerk and door to separate instances. S1 labels in the snapshot are normalized roles on that map. The only eligible contractor and recipient are fixed. Claim uniqueness is scoped to this campaign and its single job. The origin pins exact module bytes, seed and identities. Full successful intents reconstruct the journal and event sequence. Save validation permits up to 32 commands and 48 events. The longest lawful single-cell path has 29 commands. The one quiet stream uses the 008 linear congruential step mapped to d12. Seeds 1972 and 1757 exercise faces 1 and 12. Consumptions appear as dp6Draws. A round ID is the campaign UUID plus roundOrdinal. Event sequence is one-based. A staged close drains the only due event before reset. The fixture has no other pending intervals. No encounter or regional entry point is exposed.

The west-local-1 campaigns store keeps a current snapshot and at most one distinct earlier snapshot per campaign. Explicit recovery uses the current generation token inside the write transaction to prevent a stale promotion. Saving immediately after loading the previous snapshot promotes it and sets previous to null. A request for an unavailable previous snapshot returns invalid and leaves the selected session unchanged. If the player commits a new action before saving, the recovered snapshot becomes the fallback. Neither path retains the discarded head. A redundant ordinary save preserves the existing fallback. An aborted promotion leaves the stored pair and token untouched.

Storage tests interrupt the browser transaction from Playwright. Headless rollback tests interrupt event insertion in the test process. The seven isolated guard inputs live only in tests/b1/verify.mjs and call the same pure predicates as the engine. No debug operation is shipped. See matrix.md for event order and the archive for unmodified S1 files. The legacy worker, authoring and save paths remain unchanged.
