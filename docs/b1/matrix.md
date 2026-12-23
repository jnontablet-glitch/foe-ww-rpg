# B1 frozen test targets · 22 December 2026
Parent 2f9610b4274f9c470bb159afc44238f62ef5286a. S1 manifest SHA-256 67454c76681c0c1ec7dfeb003c2b3136f1c4058785e6ed2827784d2f6df986c9. Files under tests/b1 pin the S1 comparison oracle, unchanged 009 negatives and both byte-exact published test inputs. Each oracle field except label maps directly to state. Check both paths and restore every prefix. Label is a waypoint only. The fixture has one actor and locked 5-ft directed selections on a bidirectional map.

| Input | Ordered private event kinds | Current round after | Policy after |
|---|---|---|---|
| start | created | 1 | unbound |
| accept | accepted, reserved, charged, reset | 2 | unbound |
| walk | moved per command | unchanged | unchanged |
| open | opened | 2 | unbound |
| take | held | 2 | dungeon |
| close | charged, quiet, reset | 3 | unbound |
| deliver | received, credited, claimed, paid, charged, reset | 4 | unbound |

Each event carries seq (one-based), revision, roundOrdinal of source, elapsedSeconds and policy. Charges use settlement, dungeon, settlement. Cursor equals dp6Draws. Quiet records face, eligibilityChecks (1 only on face 1), spawned 0. Before close x0 is yard with boundPrimary annex, primaryRemaining 0, parcelSlotsFree 0, closeEligible true. Only closure rolls. Test seeded 1 and 12 faces, staged abort on draw and payment, no time on idle, exact close retry, second close rejection. Run duration, boundary and rounding controls independently.

Public local-view-1 exposes campaign, actor, revision, physicalZone, roundOrdinal, policy, primaryRemaining, elapsedSeconds, distanceUsedFt, closeEligible, x, contract, inventory, observed contacts and objects, known door, caps, receipt and enabled actions. Campaign and opaque per-instance handles are distinct UUIDs. No hidden IDs, eligibility, cursor, journal or RNG. N6 uses the internal handle at W2. N12 uses B observed at W4. No public diagnostic reveals identity. Exact original retry returns original outcome alongside current view. Changed envelope with same command ID conflicts.

L01–14 apply at engine and adapter level. N1–20 and N31 use actual prefixes, N27–30 one publication fault each, remaining seven pure guard tests only. Assert unchanged revision, events, save head, RNG, replay and continuation. Check full and partial legs, zero, reversal, blocked, overshoot and mixed paths. Exercise validated worker requests, IDB abort, CAS, previous generation, portable collision/clean restore, isolated profiles, two campaigns, legacy saves and GMK. Repeat 008 harnesses. Independent QA owns 44-row disposition. Final specialist content, player controls, mouse and keyboard parity deferred to B2/B3.
