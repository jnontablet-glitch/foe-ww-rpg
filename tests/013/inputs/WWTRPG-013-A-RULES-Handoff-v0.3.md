# 03 → 01, 02 and 06 · WWTRPG-013-A-RULES v0.3
27 December 2026 · 03 corrections for planning retest · Supersedes RULES v0.2

- [WWTRPG-013-A-RULES-Authority-v0.3.md](https://chatgpt.com/library?file_id=libfile_99a3493e6fcc81918ddf5a6fc48b0782&account_id=personal)
- [WWTRPG-013-A-RULES-Check-v0.3.py](https://chatgpt.com/library?file_id=libfile_b91b570d7f888191a1d9cf0b84bbb456&account_id=personal)
- [WWTRPG-013-A-RULES-Sources-v0.3.json](https://chatgpt.com/library?file_id=libfile_fca989d5490481919050a1d3bfcedf9b&account_id=personal)
- [WWTRPG-013-A-RULES-Vectors-v0.3.json](https://chatgpt.com/library?file_id=libfile_f44c1c1a97d08191be11a97f414f2d5b&account_id=personal)

**QA-013-A-01** Reproduced the missing Sprite-Bot ability section on v0.2. The old checker passed without those facts. New source and vectors cover Scout ¶9–35 and Sprite-Bot ¶5062–5077, seven authored abilities with full text, costs, frequency, ranges and inclusion evidence, both sizes, resistances, printed attacks and loot. All seven are private definition facts. Execution is deferred. No grant fiction, item instantiation or extra wallet credit.

**OBS-013-A-01** Corrected Register ¶233 to 012-C v0.1. Unchanged commit, checkpoint and digest. Six revision tokens and all 384 selected paragraphs matched native documents on 27 December. Counts by source were core 281, npc 48, fac 39, haz 4, gdd 7 and reg 5.

**02** Pin v0.3 hashes and reconcile with 05 selectors. Demonstrate typed, lossless normalization and round-trip of both blocks before freeze. Test authored abilities separately from acquired perks, explicit unknown resistance magnitude, printed attack inclusion, one loaded magazine with no second balance and no cross-owner feed. Carry forward Copper Gauge 7/9 HP, 2/2 SP and 25 caps in disposable worlds only. QA-013-A-02 placement and OBS-02 branch, closure, bounds and import proofs stay with the respective contract owners.

**06** Run python3 WWTRPG-013-A-RULES-Check-v0.3.py beside the exact JSONs. The source file is hash-pinned including the terminal newline. Original 34 negatives retained plus 23 new ones. Verify the normalized definition against the printed rows independently. 03 tested static rules only. No 013-B runtime or UI verification, source edits, save conversion or deployment. 01 retains the planning gate.

## Reproduction and SHA-256

~~~
PASS 7 authored abilities, two blocks, attacks and loot evidence, 7 feed and 10 integer controls
PASS 8 pool calculations, 5 raw adjustments and spent SP snapshot
PASS 3 snapshots, 57 rejected mutations, 20 tier boundaries, action, spell, prerequisite, ammo and modifier controls
ae047c15fa8d378dd28412bcf857438d2acc348d6c37719f5b7c83af43030740  WWTRPG-013-A-RULES-Authority-v0.3.md
941fe67598e4858820662c3b84da89b082ad71b5fc65021c0329d88c369c7855  WWTRPG-013-A-RULES-Check-v0.3.py
d5cb19d95e5bc0f75eff2f245246a63e3c72e022671659c455b8a8c405b14170  WWTRPG-013-A-RULES-Sources-v0.3.json
4e771dd857087e510e724fa5cb27efa294242b23346bc5e1934401d2652d9208  WWTRPG-013-A-RULES-Vectors-v0.3.json
~~~
