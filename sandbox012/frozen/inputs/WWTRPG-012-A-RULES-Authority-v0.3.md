# WWTRPG-012-A2 · Positioned characters and free movement
03 · v0.3 · 24 December 2026 · Planning review only

**Finding for 01.** No direct contradiction with the proposed bounded settlement test. A standing character occupies a position independently of the floor beneath them. An actor selected across a counter can be observable without being reachable. Ordinary speech, previously disclosed information and a substantive social exchange require separate treatment. Adjacency, a stationary cast and one-primary scripted conversation are scoped design choices. No social formula, NPC simulation or implementation is authorized.

[Register revision 22](https://docs.google.com/document/d/19HdzKWEg61Oj9nzeCfHoZQdHZjFxAdl2jDpSUCTEA9I/edit) governs. See the companion Decision Sheet and Sources. The latter retains the prior source inventory, ordinal Google Docs excerpts, register orders, key definitions, draft links and the Player Core revision crosswalk. It also identifies the B3 baseline, which stays intact alongside 011. Earlier v0.1 mixed geometry examples are explicitly isolated in the revised vectors.

## Rules reconciliation

| Source | Established meaning | Bounded test treatment |
|---|---|---|
| [Player Core r63794](https://docs.google.com/document/d/1cfqF-pIkoBstdYRN0LAep_anQeYsQMeniOwyCWRvrm4/edit?usp=drivesdk) ¶21–22, 39–43, 409, 500, 588, 752 | WW Conversation is under Charisma. Specific modifiers apply to particular checks. Luck replaces level in proficiency. | No automatic Diplomacy conversion. No actor placement, eligibility or greeting DC derived from a skill. Retain raw SPECIAL and separate modifiers. |
| [PF2e Player Core ch. 8](https://2e.aonprd.com/Rules.aspx?ID=2263), Grid Movement, Moving Through a Creature’s Space, Objects | Creatures can sometimes pass through willing occupants. There are exceptions to the usual end-of-turn occupancy restriction. Objects vary in obstruction. | Reject occupied endpoints. Exclude occupied transit from this test and label it unsupported. Do not make every actor’s cell permanent wall terrain. Do not implement willingness, Tumble Through, size exceptions or movement AI here. |
| Same chapter, Reach, Line of Effect and Speaking | Typical physical reach is 5 ft. Effect paths can be obstructed. Brief speech is possible without a dedicated encounter action. | An authored cardinal approach one clear edge from a willing person is the test contact condition. This does not establish a universal range for speech, hearing or sight. A visible person behind a barrier cannot be engaged through it in this test. |
| [PF2e Diplomacy](https://2e.aonprd.com/Skills.aspx?ID=39), Gather Information and Make an Impression | Seeking a change in attitude or canvassing a community has distinct prerequisites, times and checks. | A supplied factual answer from a willing character is neither procedure. Do not roll, improve disposition, grant services, reveal unrelated facts or invent WW rank mappings. Defer requests for influence, persuasion, price negotiation and recruitment. |
| [Settlement generation r18](https://docs.google.com/document/d/1n95wvRc0QQ0ePSAjszW4ZlDYdI_XjP5ZiIsU0vrIEPE/edit?usp=drivesdk) ¶1808, 1893–1907, GDD r3 ¶29–31, owner rulings and register | A known contract is objective-based. One settlement exchange consumes one primary. A completed exploration round costs 600 s, encounters 6 s, one clock. | Scripted substantive Talk consumes one primary for the exchange. Explicit close advances time. No cost per line. No optional job resolver or automatic B3 close. |
| [Dungeon r28](https://docs.google.com/document/d/15jRAo0h6KDcg7uQi67yTG6io4hBBewWSzblyzUgoGIs/edit?usp=drivesdk) ¶12, 672–83, 753, 767–68, 861 and PF2e Interact | Known doors retain state. Lock resolution, first opening and subsequent crossing are different operations. Dungeon checks belong to Dungeon Turns. | LK is cleared, previously opened, operable and unlocked. Open incidentally from either allowed endpoint without crossing. CD and dungeon exposure are excluded. No encounter check for an ordinary settlement close. |

**Source change.** The WW Player Core moved from Drive revision 63694 to 63794. All nine previously selected lines matched exactly at the updated locations. The lockpick block moved from ¶1286–1291 to ¶1292–1297. Seven character and social excerpts were added. The other three Drive pins still match. This is a scoped comparison, not a review of every change. Do not alter accepted 002/009 evidence or saves.

## Character and interaction contract

Maintain separate layers for terrain, edges, objects and character instances. Each actor needs a campaign-scoped stable identity, definition reference, current cell and individual conversation facts. Derive blocking from current occupancy. Never use the glyph, display name, quest, tile or UI anchor as identity. Check unique positions, valid terrain and reachable approaches at validation. No two active occupants share the same test cell. A hypothetical changed position in a negative test is a precondition, not an NPC movement rule.

1. Show only authorized current projections. Memory of an absent actor may expose previously disclosed facts, never a current handle, live location or Talk permission by itself.
2. Selection and path preview are free. Target a reachable approach cell rather than the actor’s cell. Offer the actual route for explicit confirmation. Do not automatically walk, open doors or speak on selection. Use only disclosed valid geometry.
3. Revalidate identity, campaign, revision, current perception, contact permission, position, approach, clear interaction edge, topic and remaining primary at commit. Support public unavailability without hidden IDs, reasons, topic lists or differences between unknown and nonexistent targets.
4. A substantive authored exchange commits one actor-specific topic and spends one primary once. Suggested semantic unit is selecting the meaningful topic and receiving its authored answer together. Further lines of that answer are presentation. A distinct substantive topic requires an available primary. Rereading known content is free. A permitted harmless attempt may return authored no-effect feedback. An unsupported operation rejects. Neither changes game state, RNG, activity, revision or time.
5. Persist the actor’s identity, committed topic, disclosed reply key, clock, movement, remaining primary and retry receipt. Preserve others unchanged. Reload, reselect, leave and return without duplicating a disclosure. Reject a new conflicting request, and return the prior result on exact retry without another commit. Dialogue presentation cursor is separate from gameplay state.

### QA-012-A2-01 · S04 revision correction

This revision supersedes v0.2 for the worked S04 chain. All 42 historical classifications, the other 55 supplemental vectors, Sources v0.2 and Decisions v0.2 remain unchanged. The [06 review](https://chatgpt.com/library?file_id=libfile_dfd6481aaaf88191812aac62c3e3ba62&account_id=personal) identified the missing walk revision. Use the sequence below with [02’s S04](https://chatgpt.com/library?file_id=libfile_450ce73661288191862ac5786d603d1c&account_id=personal).

| Operation | Revision after | Cell | Ft used | Primary left | Ordinal | Elapsed s |
|---|---:|---|---:|---:|---:|---:|
| Start | 0 | A | 0 | 1 | 0 | 0 |
| Talk w, then continue reply | 1 | A | 0 | 0 | 0 | 0 |
| Walk ABA | 2 | A | 10 | 0 | 0 | 0 |
| Restore, reread, retry original, then try fresh spent topic | 2 | A | 10 | 0 | 0 | 0 |
| Close | 3 | A | 0 | 1 | 1 | 600 |
| Walk ABCKJ | 4 | J | 20 | 1 | 1 | 600 |
| Talk p (T18) | 5 | J | 20 | 0 | 1 | 600 |

Each selected path commits once. Only the exact retry returns the revision 1 receipt. The current state remains at revision 2. A fresh request on the spent topic rejects. For the chain, use the ordered S04 snapshots and carry state forward. A1, T12, T14 and T17 retain independent setup values outside this sequence. The elapsed clock and ordinal advance once at Close. Reply keys w.intro and p.intro are stored separately. The third actor has no reply.

**Worked chain for 06.** At A read the already disclosed label for Fair Weight at H. T1 obtains a non-quest answer and spends the primary. T16 continues that answer at no additional cost. Walk A–B–A, 10 ft total. Restore and reread the same answer. Close once to advance 10 minutes. Walk A–B–C–K–J for 20 ft. T18 obtains Blue Carbon’s separate answer at M. Fair Weight’s topic remains known. Line Feed at O remains untouched. No job gate or RNG. The synthetic rollover clock starts at 23:50. Keep it separate from the proposed 05 locale origin of 299 AEW Day 1 at 08:00:00. QA-012-A2-02 requires a separate normalized binding by 02/05/04. This example does not supply live handles or map coordinates.

## Applicability and clock

- QA-012-A-01. Preserve all 42 historical descriptions as non-live examples. D3/D4 are isolated CD geometry. D9–D13 are the same-context LK replacement including the alternative aisle. D14–D17 gate preview, opening, ingress and an attempted return path through CD. R5/R6 are quiet-dungeon controls only. R7/R8 stay gated. Never expose the far side to attempt a test.
- QA-012-A-02. For this clear Speed 30 settlement test count every cardinal edge as 5 ft including reversals. At 300 ft/minute the outer allowance is 3,000 ft. Validate the entire disclosed path first. Spend the affordable prefix only on a valid route. Exact fit stays open. Persist the suffix, close explicitly and revalidate on confirmation. No automatic continuation or time charge. A revisioned cancellation removes only the suffix and creates its receipt. Retrying does not write again. Reject any invalidated suffix while allowing cancellation. Permit close after positive movement or a primary even when both occurred. Refresh once. No empty, wait or incidental-only close. Preserve an available primary or legal movement after an incidental action. Do not strand the actor at a boundary.
- QA-012-A-03. P13’s 602 edges fit the 4,096-edge design limit. The three segments use 1, 600 and 1 edges, with two intervening closes. Final revision 5, ordinal 2, elapsed 1,200 s, 5 ft used at A. Larger-than-allowed requests must fail before staging. If 602 edges exceed a protocol cap, retain the arithmetic probe independently and test permitted request sizes. 02 owns limits, storage, rollback, retry and wire semantics.
- Clock. The vector origin is a synthetic day 1 at 23:50:00 in 299 AEW, independent of 05’s chosen starting time. Derive day and time from the pinned origin plus elapsed seconds. At +600 s show day 2 at 00:00. At +6 s in the separate encounter example show day 1 at 23:50:06. Keep the ordinal internally. No year-length inference. Save the origin and elapsed value. UI focus, preview, idle, refusal, reload and retry cannot advance time.

## Reading the evidence

Vectors uses independent defaults → setup → delta. Revision counts are local to each example. Setup is an isolated precondition, not an importable save. The legacy object preserves its own defaults. The new graph copies settlement geometry from 05’s Paperweight draft, omits the withheld zone and adds a synthetic O/KO approach solely for the third actor. All three authored topics are proposed test conditions, not additions to 05’s original inert content. The graph cannot substitute for the expanded multi-area draft. Rebind examples to actual actor handles and alternate approaches when available.

Run `python3 WWTRPG-012-A-RULES-Check-v0.3.py` beside Vectors v0.3 and unchanged Sources v0.2. Checks cover selected static properties including scope, actor eligibility, movement, paired public responses, pause arithmetic and time. The 42 legacy descriptions and 56 supplemental examples are planning inputs. No gameplay, persistence, browser, independent QA or production changes were performed.
