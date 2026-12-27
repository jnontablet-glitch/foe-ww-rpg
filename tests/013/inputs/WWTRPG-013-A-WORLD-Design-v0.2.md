# A character across campaigns

WWTRPG-013-A · 05 World and Content · 27 December 2026 · v0.2 proposal for 01 and 02

**Decision requested.** Keep one immutable encyclopedia identity across editions. Materialize that identity once per campaign, including after death. Permit multiple instances only for explicitly repeatable templates in different reserved slots. Importing an edition does not change an existing world. Defer promotion of campaign progress until a separate owner decision.

## QA-013-A-02 · Which actor may see a self card?

**Use private projection only for Copper Gauge.** Keep three contexts separate. No synthetic character has a playable handle. The authorization model below requires 01 approval and coordinated 02/04 pins.

| Gate | Fixture and authority | Evidence required in B |
|---|---|---|
| T03 storage | Disposable qa.a and qa.b each contain the four mapped actors plus the five unplaced slots in Vectors.disposable. Only map.visitor is main. | Verify the actual worker and IndexedDB snapshots before and after spending, reopen both, compare seed and independent item owners, and check recovery branches. No self-card authority follows from storage. |
| T06-private | Take detached read-only copies of sample.pc and sample.second from each verified T03 snapshot. Use the test-only context below. | Run the pure projection against four snapshots and compare exact permitted objects. No browser, player request, save write or real-map placement. |
| T06-browser | Real integrated C descendant, only the four map aliases. Brass Key remains the only main. | Verify visitor self audience and travel, visible NPC observed allowlist, Select, visibility loss, stale handles, spent topics, no costs or private data in wire, DOM, accessibility and logs. No synthetic cards in this acceptance test. |

The four private cases use A initial (7/9 HP, 2/2 SP, 25 caps), A committed after one of each (6/9, 1/2, 24), A reopened (same), B reopened (initial). A separate mutation stress test changes death and other fields. Never use its dead actor as an authorized card input.

**Context construction.** Only a private test harness may create this overlay. It retains the source campaign, verified branch, revision and instance IDs. Assign pc = sample.pc to fixture-left and other = sample.second to fixture-right. Each occupies one distinct live symbolic cell. Start with both visible. Set viewer, sole main, unique controlled actor and frame actor to pc. The source placement remains null and the stored main remains visitor. These copies never enter a C binding table, catalog export, save, player bundle or wire. No party or role-change command is added.

Use fresh session and view tokens on reopen. Invalidate tokens on control or visibility change. Match campaign, branch, session, generation, revision, scope, actor handle, placement and live visibility before projection. A visible non-self receives only the observed audience. Self access to that actor fails even for an identical display name. On a private control swap, issue a fresh view for other. The old handle fails and the former pc now projects observed. The second actor lacks authorization for the numerical self fields. Invalid contexts return no card. Never elevate an unplaced instance by name.

The checker models detached copies and JSON reopen only. Its 19 self denials target the privileged field path. Separate observed checks cover valid same-name and changed-control views. Its symbolic tokens and internal fixture rows are not a production API. The four card expectations match 04's v0.2 examples. Comparison pins refer to the UI v0.2 examples and TECH v0.1 matrix, whose payloads and slot lists were retained. Refresh coordinated artifact digests before freeze. Browser rendering of Copper Gauge would require separately authorized scope.

## Keys and authority

| Record | Key and lifetime | Authority |
|---|---|---|
| Encyclopedia | [namespace-qualified key, positive integer version] plus exact payload digest | Immutable origin, source record, kind, initial descriptor, mechanical sources and optional starting snapshot. Retain editions while referenced. |
| Campaign | Stable allocated campaign key, persisted before first materialization | Pins the rule revision, content manifest, definition digests, locale and slot ledger. A browser session or save revision cannot substitute for this key. |
| Instance | [campaign, reserved slot] with immutable definition reference | Current identity in this world. Control, main designation, future roles and local aliases are mutable references or facts. Never re-key on a role change. |
| Possession | [campaign, original issuance slot, item serial] | One current owner. Holder, location, container and equipped state are separate. Transfer preserves serial and changes custody atomically. |
| Presentation | Current projected handle | Resolve privately through the current view. Discard on refresh. Never store as identity. |

Use typed tuples in storage. The examples render local IDs as qa.a.instance.sample.pc for readability. Never parse those strings to recover authority. The proposed key segments use lowercase ASCII letters first, then letters, digits, underscore or hyphen, separated by dots, 64 characters overall per key. Reserve ww.c for C bindings and qa for tests. 02 should allocate creator and package namespaces locally. Existing mixed-case or punctuation-bearing source IDs remain exact opaque data. Never resolve by display name, cell, current role or array order.

An identical pinned edition can be reused. Different bytes at the same key/version are a conflict, even if labeled imported. Require a recognized publisher or explicit local allocation for a later version. Preserve identity kind and origin lineage. Reject incompatible ancestry, unknown versions and missing dependencies before installation. Never silently select latest or fork on collision.

## Origins and lifecycle

- **Player-created** records carry creator scope, stable local creation ID, rule pins and final snapshot provenance. Another player-created Copper Gauge in these fixtures shares only the name. It has insufficient facts to authorize movement or creation.
- **Authored** records carry package, revision, digest and exact source selector. A named C actor is unique. A Wailer Scout block is reusable. A particular scout found twice resolves to its original instance.
- **Procedural** records must retain generator and input versions, seed scope, stable site and issuance ordinal, and frozen output digest. Reserve the slot before discovery. Persist actual output for reload. This defines future references only.
- **Imported** entries record inbound origin, previous origin chain, package digest, original key/version and explicit trusted mapping. Deduplicate recognized originals across imports. Quarantine ambiguous mappings. Never let a new wrapper bypass same-world uniqueness.

Resolve dependencies → reserve slot and unique key → copy initial mutable facts and remap seed owners → validate all references → commit ledger, rows and revision together. Discovery of a committed slot returns its binding. A second create fails. A stale or conflicting request fails without allocating anything. A hidden slot grants no knowledge. Unload preserves the ledger. Death leaves a tombstone, history and ownership until an explicit disposition. A later main references another eligible instance in the same world. No reset, revival or inventory duplication follows from selection.

## Exact C bridge

| Existing actor | Initial cell | Private definition v1 | Reserved slot |
|---|---|---|---|
| visitor · Brass Key | c05.16 | ww.c.visitor | map.visitor |
| weigher · Fair Weight | c09.16 | ww.c.weigher | map.weigher |
| printer · Blue Carbon | c15.05 | ww.c.printer | map.printer |
| binder · Line Feed | c25.05 | ww.c.binder | map.binder |

Bind these four in a fresh descendant campaign. Initial cells are seeds. In the accepted C replay, visitor position comes from state.at and stationary cells from the locale. In B, derive the temporary routing view from authoritative instance placement as 02 specifies. Maintain one authoritative occupancy view. A future move must resolve the pinned map, legal cell, footprint and occupancy before committing. Keep the existing actor ID in topic and earned-answer references. Resolve through the binding table before effects. A map object, remembered tile or notebook reference cannot become a live actor target.

In core012c/frame.mjs resolve the current handle through rev, check actor type, session, revision, visibility and permitted operation. Keep Talk reach and topic checks. Inspect only authorized projected facts without advancing time or writing knowledge. Initially only Brass Key and Fair Weight appear. Withhold private keys, hidden occupancy, wallets, goals and relationship graphs. Keep the noncanonical 25 ft profile scoped to visitor. C supplies no wallet amounts in these actor rows. Unknown balances cannot authorize payment.

## Fact ownership and edges

Use 03 RULES v0.3 for fact states and derivations. Store provenance per fact, including explicit unknown, inapplicable and supported known zero. Omission of an optional extension provides no authority. Copy the final adjusted PC snapshot once. Do not reapply creation effects. Invalidate derived caches on input or pin changes. Keep printed NPC totals intact. No reverse inference from modifiers. The fixture embeds projections for comparison, including expected calculations that are never saved as independent inputs.

| Local relation | Required resolution and mutation rule |
|---|---|
| Faction | Pinned faction definition plus campaign membership/status and source. A template affiliation is a seed only. |
| Relationships | Directed subject and target instance IDs in the same world with sourced facts. Never infer reciprocity or a numeric score. |
| Personality and goals | Pinned descriptors or goal definitions, local priority/status and typed targets. Preserve local changes separately. |
| Knowledge | Knower, scoped fact, source event and acquisition time. Distinguish observed facts from current truth and private beliefs. |
| Obligations | Local obligation ID, parties, terms reference, state and provenance. Preserve outstanding links on death. No automatic payment. |
| Property and progression | Wallet, item ledger, ammunition, injury, current pools, conditions, XP basis, selections and death belong to the instance. Validate ownership, containment cycles, units, capacities and same-world endpoints. |

Missing required targets reject the transaction. Use explicit unresolved knowledge descriptors for rumors, never executable dangling IDs. The review vectors exercise relationship and goal edges. Other edge types remain design requirements.

## Transfer and recovery

Keep the encyclopedia outside campaign saves. Preserve exact dependency bytes or a verified recoverable bundle. Export a reusable definition with allowed seed data and its dependency closure only. Strip local IDs, effects acquired in play, relationships, location, private knowledge and obligations. A full campaign backup instead preserves all local IDs, ledger, pins, revisions and history. Restore to its own family with a checked revision. Never merge two histories. A fresh campaign reissues every instance and possession from approved seeds.

02 should bound bytes, depth, counts and strings before accepting external data, reject duplicate keys, verify versions and digests, validate references in staging, then commit under a revision check. On failure preserve the prior head and inventory. Keep 012-C bytes and reader isolated. Test interrupted writes, rollback, stale saves, malformed bundles and real browser reload in B. No automatic legacy conversion.

## Revised source and reference checks

Pin RULES v0.3 Authority, Sources and Vectors together. Preserve the complete Scout ¶9–35 and Sprite-Bot ¶5062–5077 projections, including three and four authored abilities respectively, costs, size, resistances, attacks, inclusion markers and contingent loot evidence. Preserve unknown resistance magnitude. Do not reapply spear Strength or create owned gear or wallet credits from attack or loot evidence. 02 must still demonstrate lossless normalization. No execution is enabled.

Resolve immutable seed references against the exact definition closure. Later local acquisitions require the campaign's approved pinned catalog and source selector. Do not enlarge the exported seed. Require the semantic kind in Vectors.links at each path, scoped status for the relevant edge, same-world instances for relation and obligation endpoints and any known goal target. Rumor text grants no executable reference. The seven kind checks use synthetic descriptors only. Full selector closure remains a B test.

Include verified branch in every mutable lookup. Export from the currently verified branch only. Prefix recovery retains campaign and slot IDs with fresh branch and public session, invalidates handles, isolates receipts and refuses retries from sibling histories. Test equal-revision divergent branches independently. The oracle checks branch separation for projection only.
