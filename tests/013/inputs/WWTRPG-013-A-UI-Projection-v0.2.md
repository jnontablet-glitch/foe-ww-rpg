# Character inspection from the map

WWTRPG-013-A-UI v0.2 · 27 December 2026 · 04 Interface & Visuals → 01, 02, 03, 05 and 06

**QA-013-A-02 · proposed correction for 01, 02 and 05.** Keep Paperweight’s visitor as the only main. Test Copper Gauge’s four expected self projections privately. No playable Copper Gauge card, role switch or private-stat browser test is requested. The current QA hold remains until 01 accepts the reconciled plan.

## Replacement scope for T03 and T06

| Gate and owner | Fixture and proof required in Phase B | Evidence excluded |
|---|---|---|
| T03 · 02 and 05 | Two disposable persisted worlds A and B. Four C bindings plus five unplaced test slots per world. Verify distinct owners, journal, recovered branch and durable snapshot after reopening. | UI JSON cannot prove persistence. |
| T06-private · 02 with 04 expectations | Use read-only copies of verified T03 states and the production projection function inside an isolated test harness. Compare the complete allowed extension for each snapshot. Test identity, viewer and target failures separately. | No browser, worker authorization, real placement or save claim from this harness. |
| T06-browser · 02 and 04, independently checked by 06 | Exercise the integrated worker and browser on the preserved C locale with the visitor and three residents. Check worker bytes, rendered content, accessibility, focus and side effects. | No synthetic slot, private control input, HP, SP, caps or SPECIAL in this player. |

All three runtime gates are **not run**. The accompanying checker examines saved evidence and the internal consistency of test expectations. It neither implements the reader nor executes any of these gates.

### T03 snapshot sources

In the disposable namespace only, keep sample.pc unplaced. Resolve qa.rules.pc edition 1 through each verified world's own slot ledger. Record the campaign, loaded branch, private instance reference, revision and verified head in private test evidence. Capture A before spending and immediately after one atomic debit of 1 HP, 1 SP and 1 cap. Close and reopen the verified branch from storage for A and B. Do not reuse an in-memory object. A reopened must match the committed state. B and the immutable seed must match the initial state. Capture these four inputs before later destructive controls. Keep 02's durability, XP, relation, placement, death, recovery and divergent-branch checks separate. Test legal movement on a placed actor. Never move a test slot into C.

| Example key | Verified input | HP | SP | Caps |
|---|---|---|---|---|
| worldAInitial | A initial | 7/9 | 2/2 | 25 |
| worldAAfterSpend | A committed | 6/9 | 1/2 | 24 |
| worldAReload | A reopened | 6/9 | 1/2 | 24 |
| worldBUnchanged | B reopened after A spend | 7/9 | 2/2 | 25 |

### T06-private authorization model

For each snapshot make a new isolated, immutable test context. Only the private harness may construct it. Copy sample.pc as pc and the distinct qa.user.second edition 1 from sample.second as other. They share the display name Copper Gauge. Neither string is an identity lookup key. Use separate local references, distinct test cells fixture-left and fixture-right, and a fresh handle table per context. Both cells are live and visible for positive controls. These two symbolic cells exist only in the harness. There is no C cell, locale mutation, public method, registered player or persistent placement.

Bind the viewer to pc as the unique main, controlled actor and frame.actor. Resolve the target through the current test session, branch, revision, generation and handle table. Private examples use pc and other as symbolic target labels. In B map these labels to the current opaque handles. The examples’ A.initial and revision 0 are tokens for a single static case. For each actual snapshot substitute its verified context and issue fresh handles. Reject nonexistent, duplicate, unplaced, out-of-view, ambiguous, stale and foreign bindings before projecting. Denial produces no card or identifying reason. Never treat the ability to read a snapshot as permission to publish it.

Only pc inspecting itself in the authorized context may receive the full sample shape. Inspecting other returns only the observed discriminator. Create a separate context with other as the sole viewer and main, replace all handles and inspect pc. Its old handle must fail and a fresh visible selection returns observed only. Do not request a detailed self card for other. Remove visibility and the card disappears. This exercises private policy, not a live change of control. Same-name browser selection and browser control reassignment remain untested and outside this proposal. They would require separate approval for a real disposable locale.

### T06-browser authorization model

Use the real worker with the unchanged four C bindings. At genesis visitor is at c05.16, weigher at c09.16, printer at c15.05 and binder at c25.05. Resolve current placement after movement. On the proposed ww13.wire.1 extension require exactly `{"audience":"self"}` for the visitor and `{"audience":"observed"}` for every visible resident. The base actor retains its authorized fields. The previously accepted wire.2 has no extension. A valid actor Select response must agree with its frame actor. Opening the reader sends no Select.

Compare independently seeded private states behind the same resident and public observations. Hold public inputs fixed and compare complete extensions and normalized public frames, allowing only documented transient handle differences. Inspect controls, rendered text, detached nodes, accessibility names and logs for disclosure. Keep 03's authored abilities, attacks, resistances, loot, private wallets and relationships off screen. No hidden-field flags. Exercise actual sight loss and return, campaign reload, recovery across branches with matching revisions, expired handles, spent topics, pending routes and outside dismissal. A new session or frame always clears the old reader. A failed stale lookup must never disclose whether the actor still exists.

### Reproduce the planning checks

Use Python 3.10 or later with the checker and examples in one directory. Pass the original [02 review ZIP](https://chatgpt.com/library?file_id=libfile_00e3c98ec6c88191abe9bebbf9f7abc3&account_id=personal) and [03 v0.3 vectors](https://chatgpt.com/library?file_id=libfile_f44c1c1a97d08191be11a97f414f2d5b&account_id=personal) in that order.

~~~sh
python3 WWTRPG-013-A-UI-Check-v0.2.py WWTRPG-013-A-TECH-Review-v0.1.zip WWTRPG-013-A-RULES-Vectors-v0.3.json
~~~

The ZIP supplies pinned historical frames, the TECH matrix and WORLD v0.1 binding and spend expectations only. Its earlier RULES v0.2 pin does not establish v0.3 compatibility. 02 and 05 must reconcile their own versions. See [06 finding QA-013-A-02](https://chatgpt.com/library?file_id=libfile_f3ceeee8498c8191bf6798a5c128e95d&account_id=personal).

## What the accepted build supplies

Reviewed [012-C checkpoint](https://chatgpt.com/library?file_id=libfile_010837e232cc819199ae3b52067be527&account_id=personal) at fb76b105c0fcddfeedbdef116e9c3038b62ac9d6 and [public frames](https://chatgpt.com/library?file_id=libfile_72a5900fa8e8819180902856abd1b671&account_id=personal). The player module matches the public asset manifest. The companion JSON records SHA-256 pins and seven selected examples. These observations apply to the accepted C evidence, not a running 013 system.

The eight worker files contain 55 frame samples including the current frame returned with an exact retry. Each has one controlled actor matching frame.actor. All 80 actor occurrences resolve to current terrain. The 25 NPC occurrences include 22 outside reach and three in reach. These are repeated observations, not unique people. No remembered cell in these samples has a target handle.

- In core012c/frame.mjs, project builds a fresh reference map. A visible NPC supplies a name, description, reach, actions and sometimes topics. The main actor supplies no biography or resources. Travel describes the controlled traveller only. Do not assign Brass Key a species, HP or wallet from the test Speed.
- In player012c/player.mjs, choose already distinguishes actors, objects and doors. popup creates the information control only with available conversation topics. In terminal.css the control appears only in a tight menu. This excludes visible actors outside reach and those with no questions left.
- Status currently includes clock, Speed, progress, walk information and the local campaign key. Preserve access to these self-only utilities. The key belongs in the local recovery section, never in an actor card, copied character summary or NPC markup.

## Interaction contract

| Entry | Reader behavior | Return path |
|---|---|---|
| Status or select @ → Status | Open the existing Status dialog at the self summary. Keep current travel details. Put recovery information below the summary. | Restore Status or the still-current @ menu button. |
| Click a visible actor or its In view row. Keyboard users move the cursor and press Enter. | Keep the existing action menu. Give its header a persistent information button with accessible name “Inspect Fair Weight” using the public name. Keep the close button distinct. | Closing the reader returns to the information button. Closing the menu returns to the original rail button or map cursor. |
| No topics, blocked speech, distant character or interrupted route | Inspection remains available for the live actor. Keep the worker's ordinary action eligibility. Only show a Talk price when Talk is actually offered. | Preserve the interruption and its current confirm/cancel controls. No automatic movement. |
| Selection disappears, frame replaced, campaign changes, load, retry or recovery | Discard the open character view, detached references and late callbacks. Remove its text from the DOM and accessibility tree. | Focus the current map when available. Never restore a stale target by name, tile, array order or previous handle. |

Use the current dialog with a named heading and visible Close button. Place public identity and the most useful facts first. At wide widths pair short values in two columns. At narrow widths stack rows, wrap descriptions and scroll the dialog body independently. Leave the map layout and anchored strip in place. Keep the dialog inside the viewport with a visible close control. Include the current clock and pending summary in self Status. A sheet may temporarily cover the map, but closing it must restore the same camera, zoom, log position and keyboard cursor.

Tab and Shift+Tab stay within the active dialog. Escape closes one layer. An outside click dismisses only and must not reach the map underneath. Keep the first ordinary action focused where it is today. When there is no action, focus Inspect. Read text literally. Never interpret a name or description as markup. Use words for state and units, with accessible expansions for HP, SP, DC and DT.

**Zero writes and zero requests.** Open, read, scroll and dismiss are local UI operations. Do not send the object Inspect operation, Select, Read, Talk, View, a movement preview or a save. Do not consult a roster or fetch by identity. No elapsed seconds, carry, primary, position, pending route, visibility, discovery, notebook, RNG, save revision or shelf changes. Opening the reader must not commit the action underneath it.

## Proposed projection for 02

Attach one small, closed inspection object to each already-projected actor in the next approved frame version. This is a proposal for 02 to freeze. C readers and wire.2 stay unchanged. An absent extension in C means use C's existing information only. The JSON's cards, sample labels, audit totals and private test controls are offline expectations, never extra wire fields.

| Field | Consumer rule |
|---|---|
| frame.actor and actors[].handle, cell, controlled | Resolve self by exact current handle plus controlled flag. Require one match. Resolve other selections from current actors only, with a live cell. Discard an inconsistent binding. Keep session, frame generation and revision internal to the viewer. |
| name, description, inReach, actions, topics | Use existing public fields. Show supplied descriptions and reach only. Retain action eligibility in the map menu. Never derive relationships, identification or contents from appearance. |
| inspection.audience | Proposed literal self or observed, assigned by the worker for this viewer. For observed, this is the only extension key. Reject inconsistent audience or unexpected fields. No client role switching. |
| Private self identity only | Exactly species, background, level and age as in the synthetic examples. Age is explicitly unknown. |
| Private self resources only | hp and sp each contain independently tagged current and capacity facts. caps is the individual's balance. |
| Private self SPECIAL only | Seven entries keyed by STR, PER, END, CHA, INT, AGI and LCK. Each contains raw and baseMod. No effectiveMod, XP, source, private reference or extra group. |

Paperweight Status retains its base self name and frame travel. All additional sheet fields remain reserved. No editing, equipping, recruitment, transfer, encyclopedia navigation or creation controls.

**Fact vocabulary.** A permitted scalar is an object with state known and a typed value, or state unknown or inapplicable without a value. Render known zero as 0, unknown as “Unknown” and affirmative inapplicability as “N/A”. Omission creates no row, icon, count, tooltip, blank placeholder or accessible label. If only one resource component is permitted, label it separately. An unsupported computation supplies no executable value. Do not turn missing values, negative test products or recovery failures into a zero balance. A malformed extension should be refused by 02's validator. If encountered by the reader, discard the extension and retain only safely bound base information.

**Disclosure boundary.** 02 must resolve the campaign-local instance from current authoritative placement, validate the viewer and build the allowlist before serialization. Durable identity, provenance, ownership graphs, role flags beyond existing control, private stats, injuries, relationships, intent, goals, knowledge, undisclosed locations and hidden occupancy stay private. Never spread a private record into a public object. Never transmit a “hidden” flag that reveals whether a field exists. Neither memory nor a notebook speaker confers visibility. A world-local instance can keep its identity across revisions while every public handle changes. No cross-world UI cache.

## Worked cards

| Selection | Visible content | What changes |
|---|---|---|
| Brass Key, exchange/prefix | Brass Key · Day 1 · 08:00:00 · Speed 25 ft per 6 s · Walk progress 3/5 | Existing self Status. No inferred character data. |
| Fair Weight, counter/0 | Fair Weight · Out of reach · current public appearance | Inspect remains available. Talking is unavailable. |
| Fair Weight, exchange/prefix | Fair Weight · In reach · same supplied appearance | The menu offers Talk. Reading costs nothing. Only the separate completed reply advances the sample clock to 08:10:00 and retains 3/5. |
| Blue Carbon, counter/6 → 7 → 8 | Visible → absent → visible | At 7 the 189 remembered cells provide no target. At 8 require fresh selection with the new handle. |
| Copper Gauge, private expectation only | Kirin · Roboticist · Level 1 · HP 7/9 · SP 2/2 · 25 caps · AGI 15 (+2) | After the independent world A spend, show 6/9, 1/2 and 24 caps even after reload. World B stays unchanged. This is not Brass Key. |

## Handoff checks

03's [authority v0.3](https://chatgpt.com/library?file_id=libfile_99a3493e6fcc81918ddf5a6fc48b0782&account_id=personal) and [vectors v0.3](https://chatgpt.com/library?file_id=libfile_f44c1c1a97d08191be11a97f414f2d5b&account_id=personal) govern synthetic examples. The following are acceptance expectations for later integrated verification.

1. Swap populated and absent private NPC data behind identical public observations. Compare the public character extension, DOM, accessibility text and control availability. All must remain identical. For Wailer Scout the printed CHA modifier is +0 while raw CHA and Leadership are unknown. None appear in an observed card.
2. Keep rule arithmetic controls in T01. They do not authorize additional UI fields. T06-private compares only the four allowed snapshots and explicit access cases.
3. In T06-browser use the real Blue Carbon visibility sequence and stale selections. Never switch the C main. Same-name and changed-control checks belong to T06-private.

4. Capture command count, persisted head, public state and camera before and after reader use. Exercise mouse, keyboard, outside dismissal, stale focus, pending routes, hidden actors, exhausted topics and long names. Repeat at 1360×960, 1280×768, 1024×700, 800×700, 640×700 and 819×560 at base, targeted 150% text and 125% CSS magnification. Require no page scrolling, clipped controls or loss of current map context.

**Gate.** 02 owns field names, public validation, instance resolution and versioning. 01 approves the disclosure policy and contract. 04 supplies an adapter only if requested after approval. 06 may review the plan once A inputs are assembled. No runtime, independent QA or deployment claim.
