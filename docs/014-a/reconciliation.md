# WWTRPG-014-A · Correction record for 01 and 06

29 December 2026 · 02 Technical Lead · planning only

The parent is the exact v0.3 reviewed by 06, commit 75a4439167382cc188b4d9ca962ed35ee72ef514. The evidence folder records the baseline failures reproduced with the independent script. Old failures are expected only there. Use the corrected inputs and current checkers for retest. Retain 013-B v0.2, all legacy readers and the live 012-C deployment without changes.

| Finding | Parent behavior | Corrected expectation and evidence |
|---|---|---|
| Q014A-01 · Major | STR 16 Earth Pony Driver had limits 8/13. At 9 Bulk the candidate applied Clumsy, and at 14 it rejected the build. | 12/17. At 9 Bulk use 30 ft, Dodge 13 and 605 seconds. At 14 use 20 ft, Dodge 12 and 607.5 seconds. At 18 reject for overload. Check all 40 combinations, all nine original Donkeys at 16/23 and all eleven walks in A04, A12, A38 and A47. |
| Q014A-02 · Moderate | Repair / Repair / Sorcery was accepted. | Reject the duplicate upbringing. Repair / Sneak / Sorcery re-enables education. The independent Sorcery repeat reaches seven points. Check A09 and A48. |
| Q014A-C01 · Coverage | Only the empty Debtor grant was demonstrated. | Verify the 0 and 75 endpoints, reject 80 and a synthetic 75.01, remove and restore goods, keep one free and one paid water distinct, replay the original debt. A13, A45 and A46. |
| Q014A-R01 · Owner decisions | Guarded exceptions for meals, prices and dart loads. | Rations portable, other meals consumed immediately. Gun Elemental adds 25 caps, shotgun retains 25 percent. All four dart variants compatible with independent balances. A40 and A49. |

## Exact inputs

Use 03 RULES v0.3.3 and TECH, UI and WORLD v0.3.1. Preserve the approved WORLD Mountainhoof source v0.2. The 19 operations and creator channel remain unchanged. Inputs are pinned by digest in inputs.json and the complete bundle manifest. sources.json retains the original orders alongside the later owner decisions. The later rulings and the 29 December owner-confirmed Donkey order in RULES take precedence over prior conflicting language.

## What was checked

The integrated runner recalculates limits from whole STR and compares the same outputs across technical excerpts, interface cards and world fixtures. The 05 checker calls the unchanged 013-B forecast function on eleven paths, including fractional carry after Talk. Stored movement time is whole seconds plus a fraction of a six-second increment. A posted 606 with 1/4 carry is exactly 607.5 physical seconds. The technical review also tests grant provenance and validation failures before checking the complete specialist handoffs and UI archive.

This is static evidence. The 49 matrix rows remain prospective runtime tests. No independent retest, implementation, save migration, deployment, browser session or production acceptance is claimed. 01 controls the release of this exact successor to 06.
