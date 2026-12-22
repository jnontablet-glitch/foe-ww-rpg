# WWTRPG-002 · Rules for the depot proof
Role 03 · PnP Rules & Game Data · 22 December 2026 · v0.3 · Submitted for Production review

**Recommended A6 proof.** Use a basic Stride followed by Pick a Lock. Keep Field Command and DP-6 as separate regression cases. This revision supersedes v0.2 and preserves raw SPECIAL scores.

## Authority and inheritance

On 22 December 2026 the owner confirmed in chat 03 that PF2e supplies omitted rules and that active party capacity equals the Leadership modifier. Apply explicit Wasteland West rules first. Consult PF2e only for the missing part of a rule. The owner confirmed the Remaster fallback with one explicit exception. Retain original PF2e raw ability scores for all seven SPECIAL attributes.

**Character data for 02 and 06.** Keep the raw integer and derive the base modifier using `floor((score − 10) / 2)` per [original Core Rulebook p. 20, Table 1–1](https://2e.aonprd.com/Rules.aspx?ID=77). Preserve odd values across export and reload. For example, Agility 14 and 15 both yield +2 but only 15 reaches the first extra-action threshold (WW Player Core ¶21). Check Field Commander against raw Charisma 16 (¶911–915). Keep effects that directly change a modifier separate from score changes (¶3264–3279). If an enemy supplies only a modifier, leave its exact score unknown.

Charisma 17 gives +3. If the final Leadership skill modifier is +4, the active party cap is four including the leader. Use the supplied Leadership total directly. This example assumes a skill total for testing.

- [Playing the Game, chapter 8](https://2e.aonprd.com/Rules.aspx?ID=2263) covers checks, degrees of success, diagonal movement and encounters. A round takes 6 seconds across all participants. Start with three actions per ordinary turn, applying WW actor and Agility adjustments where applicable. Do not add bonuses already included in a stat block.
- [Stride, p. 418](https://2e.aonprd.com/Actions.aspx?ID=2305) costs one action and allows movement up to land Speed. On clear level ground a 30 ft Speed allows six straight cells or four diagonals. Diagonals alternate 5 and 10 ft across all movement in the same turn. Save parity between actions and reset at turn end.
- [Pick a Lock, p. 247](https://2e.aonprd.com/Actions.aspx?ID=2412) costs two actions. Use WW Lockpick, WW tools and the WW security DC. WW success unlocks the selected door. The sample uses a trained character with a proper pick. Do not assume a broken PF2e tool component maps to a specific WW consumable.
- For a check add the final applicable modifier to d20. Relative to DC, margins of +10 or higher critically succeed, 0 through +9 succeed, −1 through −9 fail and −10 or lower critically fail. Then shift one degree up on a natural 20 or down on a natural 1, bounded by the four outcomes. Apply other degree adjustments afterward. Use the same baseline for attack rolls with WW attack statistics and defenses. Core ¶22 replaces level in proficiency with the Luck modifier. Custom rank names and DT still need local mappings.

### A6 test vector for 02 and 06

Use a test actor with land Speed 30 ft, three actions and a final pre-tool Lockpick modifier of +4. These are fixture inputs. Place a known closed mechanical door adjacent to the destination. Use the DC 16 example below. Stride six clear straight cells, spend one action and save with two remaining. Replay the two-action attempt with the same RNG state. A controlled face of 7 plus 4 plus the tool’s 5 equals 16. The door unlocks and stays closed. Actions remaining equal zero. The opening trap draw has not occurred. A face of 6 fails, 17 critically succeeds and 1 critically fails. Compare position, action budget, door state, next draw and event order after reload. Reject stale intents before spending resources. Charge the 6 seconds once when the entire round completes. Neither action alone advances a Dungeon Turn.

## Source inventory

The [Core Documents folder](https://drive.google.com/drive/folders/1USAjEYW3NhxYodAkdN7n7KD1L3HMEwY9) contains six working Google Docs. The GDD is the digital design input. Links open living documents. Drive revision numbers and UTC modification times identify the observed versions. Paragraph numbers count the Google Docs text export from 1 including table entries. Locate by heading if numbering changes. Recheck changed sources before accepting an update.

| Source | Drive revision | Modified UTC | Evidence and use |
|---|---:|---|---|
| [Fallout Equestia: Wasteland West - Player Core](https://docs.google.com/document/d/1cfqF-pIkoBstdYRN0LAep_anQeYsQMeniOwyCWRvrm4/edit?usp=drivesdk) | 63694 | 2026-12-21T18:46:39.689Z | Stats/Skills ¶15–55, Infiltrator ¶675–680, Field Commander ¶911–915, tools ¶1286–1291. Character and item facts. |
| [Fallout Equestria: Wasteland West - Factions and Settlement Generation](https://docs.google.com/document/d/1n95wvRc0QQ0ePSAjszW4ZlDYdI_XjP5ZiIsU0vrIEPE/edit?usp=drivesdk) | 18 | 2026-12-21T18:46:38.955Z | Local situations ¶2160–2163. Weekly event check only. No settlement turn inferred. |
| [Fallout Equestria: Wasteland West - Hexcrawling](https://docs.google.com/document/d/11sqO2rHuRraezhAb4WqBfitRSq_UtclwgXMERiOG6eg/edit?usp=drivesdk) | 14 | 2026-12-21T16:38:37.681Z | Overland Travel ¶1–23. Day scale and terrain, outside the interior proof. |
| [FoE Wasteland West — Dungeon Generator (Map v1.16 + Population v0.4) — Playtest Draft](https://docs.google.com/document/d/15jRAo0h6KDcg7uQi67yTG6io4hBBewWSzblyzUgoGIs/edit?usp=drivesdk) | 28 | 2026-12-21T16:35:16.001Z | Map ¶12, 166, 277–278, 499, 508. Security and time ¶663–683, 752–768, 861–862. Primary depot rules. |
| [Fallout Equestria: Wasteland West - Enemies](https://docs.google.com/document/d/1dJmJCLyMKuh-mu5dmz3dpGwD6C2wrUGjchcT_j8e7bE/edit?usp=drivesdk) | 1523 | 2026-12-21T15:20:39.657Z | Tribals → Wailers ¶9–28. One actor extract for speed, combat fields and level. |
| [FoE: Wasteland West Encounter Threads and Quests](https://docs.google.com/document/d/1UnVWOviQm0CJxFOe6a5hAM0ILpKQPKk5llOIGQ-lwjE/edit?usp=drivesdk) | 14932 | 2026-12-14T02:55:39.997Z | Narrative Threads ¶1–4. Content reference only. No authority over depot outcomes. |
| [FoE Wasteland West Text RPG — Game Design Document](https://docs.google.com/document/d/1Hx7PtbkdvAqnRkpn6L-eLSioL5UMxmoawKEUMvh9_iw/edit?usp=drivesdk) | 3 | 2026-12-22T18:45:40.915Z | ¶17–23, 29–35. Digital design, companion autonomy and local grid. |

The Dungeon Generator is labeled Map v1.16 + Population v0.4 playtest draft. This inventory uses the working sources over derived booklet layouts, backups, older hazard drafts and simulator defaults. PF2e inheritance follows the owner ruling above. No separate general resolution chapter or regional boundary dataset was identified in the working folder.

**Project controls.** [Production Register](https://docs.google.com/document/d/19HdzKWEg61Oj9nzeCfHoZQdHZjFxAdl2jDpSUCTEA9I/edit) · [Architecture v0.5](https://chatgpt.com/library?file_id=libfile_484f6515a26c81918eb41dbabb589a06&account_id=personal) §§4.2–4.4, 6 · [WWTRPG-006 v0.1](https://chatgpt.com/library?file_id=libfile_60f2087d9a8481919a93dbd09c5056fe&account_id=personal) A3 and A6. Phase A uses synthetic content. Phase B requires 01 acceptance, relevant 06 checks and resolution of any decisions it depends on.

## Smallest playable evidence

### 1. Separate map scale from movement cost

Dungeon plans use 10 ft squares with 5 ft detail. GDD ¶31 specifies 5 ft traversal cells. One full plan square therefore spans two by two local cells. Preserve actual passage lengths around bends, landing positions, obstacles and elevation. Floor 0 is ground. Floor +1 is an index with site-specific height. Store the two landings and a connector, never derive a fixed rise from the index. Removing the sole stairs breaks walking access to upper cargo in this fixture. Recheck alternative traversal modes separately. The 5 ft cell alone supplies no diagonal, flight or staircase cost.

### 2. A bounded movement and companion example

Use an already qualified Field Commander and a willing allied Wailer Scout in an isolated test. Their alliance, positions and absence of interfering effects are fixture inputs. The perk requires level 10, Cha 16 and Skilled Leadership. Field Command costs one action (> in the entry), once per round. One ally within 60 ft must receive the command. The ally chooses either an immediate reaction Stride up to half Speed or +2 on its next initiating attack before the commander's next turn begins.

Place the commander 10 ft behind the Scout on a clear level corridor. With a reaction available and the Stride choice, 30 ft ÷ 2 = 15 ft, or three 5 ft cells. A fourth cell exceeds the allowance. Debit the commander action and ally reaction once. With the bonus choice, grant no movement or reaction debit. At 65 ft or with no means of receiving the command the target is ineligible. Reject stale requests before effects. The last safeguard comes from 006.

The GDD gives companions independent decisions, physical positions and the ability to refuse orders. The perk's two choices do not establish a general refusal probability. Keep a scripted refusal test separate. Exclude stationed and dispatched personnel from active membership. Leadership is under Charisma. Active party capacity equals the leader's Leadership skill modifier. Count the leader as an active member under the ordinary meaning of party size. For example, +4 allows the leader and three active companions. No added leader slot or fixed ceiling. A modifier at or below current occupancy blocks further recruitment. Automatic dismissal on a temporary decrease is outside the proof.

### 3. Exploration clock and check

For each completed Dungeon Turn advance 10 minutes and check once. The JSON pair means [die sides, highest triggering face], starting at 1.

| Security | Trigger |
|---|---|
| Quiet or mostly abandoned | 1 on d12 |
| Ordinary occupied | 1 on d6 |
| Heightened alert | 1–2 on d6 |
| Active fighting or organized search | 1–3 on d6 |

An encounter needs actual inhabitants able to reach the site. A trigger alone supplies neither hostility nor immediate visibility. Do not spawn a replacement enemy. Step 27A orders the encounter check before resolving an unknown door. It does not clearly specify an extra draw for every door in the same turn. Use an already known door for the proof and refer additional check timing to 01. The older every-other-round simulator cadence is unsuitable here.

**Supplementary regression cases for 06.** Use two independent tests. Save A immediately before the command and compare position, resources and once-per-round state on replay. Save B after one completed ordinary exploration turn with a non-triggering draw of 4. With a controlled next face of 1, the second turn reaches 20 minutes and requests encounter resolution. Compare the uninterrupted and restored clock, event sequence, next RNG state and eligible roster. A second campaign importing the same template stays untouched. Test stale revisions with zero clock, event, resource or RNG changes. Faces are test inputs, not a claim about a seed. No combat-to-exploration conversion is assumed.

### 4. Skill check with a traceable target

For depot:store-door, assume a known mechanical lock protecting an occupied Zone whose only controlling roster member is an enemy Wailer Scout. This is a separate setup from the allied movement test. Follow ww:scout → level 1, ww:security → 15 + 1 = **Lockpick DC 16**, ww:lock → Lockpick or matching key, ww:pick → +5 on Lockpick attempts with the item. The +5 affects the attempt, never the DC. Record DC 16 once. An empty room or later control change alone does not reroll it.

- Prefer an established fixed DC. Otherwise use the protected side, highest actual controlling enemy level including leaders and specialists, excluding turrets and absent enemies. Use the highest competing level in a contested Zone or the occupying enemy group's highest level in an unclaimed one.
- Unoccupied security uses separate 15 + 1d10 draws per mechanical lock, protected terminal or trap detection DC. A shared terminal keeps one DC. An occupied roster with no qualifying member needs a ruling.
- A keypad is an adjacent terminal. Protected terminals use Hacking. A valid key or credential can bypass a check. Unlocking leaves the door closed. Failure alone does not trigger a trap or destroy treasure.
- On the first successful opening only, 6 on d6 generates traps. Cap their number at floor(occupied 10 ft squares / 2). Preserve the result from both sides. Trap disarm uses trap type.
- Infiltrator ¶675–680 supplies specific exceptions. Omit the perk from this attempt. Resolve the ordinary check using the inherited procedure above. Track failed attempts separately from trap state. The exact item affected by tool breakage needs a WW mapping.

### 5. Combat and travel boundaries

The Scout has 12 HP, DC 14, DT 3 and three actions. Its spear is +6 for 1d8+3 piercing with Earth Pony Strength already included. Keep mutable HP, reaction use, ammunition and position on the campaign instance. The record is partial. Apply inherited encounter procedures where WW is silent. This extract does not model a full combatant or resolve custom DT interactions. Full combat falls outside 006.

Regional travel uses 12-mile hexes and daily allowances based on the slowest effective Ground Speed. At 30 ft the open-terrain allowance is two hexes per day. The GDD uses continuous coordinates. Interpolation, boundaries and conversion to local clocks remain open. Weekly settlement events do not establish settlement-round duration.

## Proposed data contract and decisions

WWTRPG-002-Rules-v0.3.json contains the source registry and nine package-qualified records plus a rulings object for owner decisions and inherited mechanics. The schema pins these rulings exactly. Each has a status, source key, paragraph interval, section and typed data. Verified means observed in the named PnP entry. Design means a GDD choice. Neither implies acceptance. Keep pending evidence out of runtime catalogs. Pin accepted versions in the consuming module. On a revision change, review affected records and replay their examples before repinning. Keep saved DCs and actor state independent of definitions.

WWTRPG-002-Schema-v0.3.json is a closed Draft 2020-12 schema for this evidence package. It checks shape and permitted record types. WWTRPG-002-Check-v0.3.py adds uniqueness, ordered source intervals and selected numerical assertions. It does not verify source truth or implement actions. Proposed engine output should identify the rule ID, revision, actor and target instance IDs, draw and modifiers, costs, effects and unresolved inputs. Missing mechanics must return an explicit diagnostic before any mutation.

**Production review.** Accept the Stride and Lockpick example for A6 alongside the relevant QA criteria. Later integration should distinguish PF2e activity durations from any settlement-specific tick, map three-dimensional geometry, and verify custom rank, DT and tool interactions. These do not change the supplied success case.

**Validation.** Run `python WWTRPG-002-Check-v0.3.py` alongside both JSON files with Python 3 and jsonschema 4. Passed schema and nine records, six rejected mutations, movement arithmetic, clock conversion, all 30 encounter faces and selected security and door constants, the Leadership binding, action budget and 12 check cases, original scores 1–25 and a separate Leadership example. Engine replay, browser behavior, source import and actual play remain untested. No PnP document, register or implementation was edited.
