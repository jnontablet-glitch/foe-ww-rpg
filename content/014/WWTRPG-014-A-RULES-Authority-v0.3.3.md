# WWTRPG-014-A · Digital character creation
03 → 01, 02, 04, 05, 06 · 29 December 2026 · v0.3.3 · QA correction candidate

This package supersedes RULES v0.3.2. Apply the [Register D1–D8 and final rulings 1–12](https://docs.google.com/document/d/19HdzKWEg61Oj9nzeCfHoZQdHZjFxAdl2jDpSUCTEA9I/edit) and subsequent owner clarifications in 03. Saddlebags use PF2e backpack mechanics. When Mercenary Big Guns would have no Rarity 4 or lower weapon, grant the lowest-cost LMG. Preserve 013-B v0.2 ece5caba17c4d0e5bf198bbbef55e47d78b6f788 as the implementation baseline. These are new creator inputs. Never reinterpret prior saves or charge equipment to an existing instance.

[WW Player Core](https://docs.google.com/document/d/1cfqF-pIkoBstdYRN0LAep_anQeYsQMeniOwyCWRvrm4/edit) matches 013's source revision, modified 23 December 2026 at 22:08:15.721 UTC. The catalog stores exact native revision tokens, one-based selectors, decision text and original evidence. Digital overrides take priority over original text including ¶105, ¶146–218, ¶295 and ¶412 where they conflict. Numeric keys locate entries in this snapshot. 02 must bind versioned identities and verified evidence, not trust source numbers supplied by a player.

## Draft, scores and persistence

Require a nonblank name, Male or Female and whole age 18–60. Start at level one, zero lifetime XP, supported pools full. Appearance optional. No required biography, party setup, forced Ghoulified or class selections. Offer uniform random choices over eight species and over eligible backgrounds after species selection. Pegasus and Zebra each admit 23 backgrounds. The others admit 22. Clear Skies is Pegasus only and Legionnaire is Zebra only.

Use STR, PER, END, CHA, INT, AGI, LCK. Keep base inputs, racial adjustments, post-generation scores, background deltas, training budget, trait adjustments, final raw, hidden credit and derived modifiers separate. Ordinary gains and penalties are +2 and −2. Explicit values override. Stacking across sources and repeated free choices within a source are allowed unless explicitly distinct. Citizen's two attributes, Chem Addict's four penalties and Gifted's two scores must each be distinct within that choice.

- **Random.** Seven ordered 3d6 triples. Three replacements total, any key including the same key repeatedly. Always use the last result. Preserve initial faces and replacement order. No keep-best. A genuine restart after exhausting all three gives a new draft, seven new triples and three replacements.
- **Point-buy.** Start each score at 10, apply species modifiers, start the refundable pool at exactly 10. Each +2 costs one and each −2 refunds one. Verify pool ≥0 and every complete step within 1–20. Starting from even scores, 2 is the lowest directly reachable value. A 2→1 partial refund is invalid. Background or trait penalties may clamp to 1. With full spend, sum after allocation minus signed racial deltas is 90. Never enforce 90 on final scores. Show unused points. The ruling describes full spend conditionally. Test examples use all ten without imposing an additional mandatory-spend rule.
- **Edits.** Key random evidence by draft, purpose, slot, source revision and eligibility set. Persist original draws, rerolls and consumed budget across editing, reload and retries. Reuse the prior valid receipt when returning to a choice. A mode change cannot reset rerolls or convert refunded points into rolled bonuses. Only a fresh draft restarts. Do not issue rolls on every preview. Stop stale, conflicting or invalid writes before any mutation.

**D1 conversion.** Replay each source once, with an integer working value u for each attribute. Floor genuine underflow at 1. The buy step limit ends at allocation. For u above 20, use divmod(u − 20, 2). Add the quotient to visible 20 and store only the private remainder 0 or 1. For u ≤ 20 show u with zero remainder. Invert with u = min(raw,20) + 2 × max(raw − 20,0) + remainder. Reject a remainder below visible 20. Undo by replay, since a clamped loss cannot be reconstructed by addition. 19 + 2 gives 20 and one half. 20 + 2 gives 21, and 20 + 4 gives 22 with no half. Only the visible whole score changes modifiers. Preserve the half through save and start. Never grant the quotient again.

## Training, traits and derived values

Use the cumulative table ¶115–145. Seed each granted rank at its threshold, add duplicates and apply the greatest qualifying bonus once. Three Trained grants make Practiced. One Practiced plus one Trained yields four points, still Practiced. Extra selections = max(0, floor((post-background INT−10)/2)), before traits. Gifted cannot create more slots. Retain Lore with an asterisk when AI is unavailable, no substitute or fabricated use. Citizen's replacement removes the former trade/Lore selections. No ordinary level perk at creation.

For each known score use floor((raw−10)/2). Trained totals add key modifier, one rank bonus and Luck modifier. Untrained adds no proficiency. Apply relevant check effects afterward. Leadership includes the leader and applicable skill penalties, including Gifted −1. The citizen example has five invested points, +5 CHA, +4 tier, +1 Luck, −1 Gifted and capacity 9. Keep situational equipment and specialty bonuses scoped. Never reuse a printed total as another bonus.

Choose zero to four distinct traits. Opposites coexist. Suppress both positive sides, preserve both costs. Use the five approved Catalog.oppositePairs. Ghoulified applies −2 STR, −4 END and −2 AGI. My Little Pony applies −2 END. Preserve diet, indoor/outdoor, time, withdrawal and equipment predicates until context is known. Apply printed save ranks, raw adjustments, size, recharge restrictions and on-use effects on their own channels. Record contextual effects even if resolution is deferred.

- HP = racial HP + END modifier. A nonpositive random result is Dead on Arrival. End that draft and reset creation. A nonpositive point-buy result warns and leaves the draft editable.
- Unicorn and Kirin have natural casting and free Telekinesis. SP = max(1, INT modifier × racial factor × trait factor), with ×2 each for Unicorn and Magic Conductesis. A noncaster has an inapplicable SP pool, including a noncaster taking Conductesis or holding a wand. Never display a fake 0/0. Device charges remain separate.
- Encounter actions = 3 + max(0, floor((AGI−10)/5)) plus applicable adjustments. Keep ground and flight distinct. Use actual effective ground Speed for movement, with the existing fractional six-second carry, 600-second Talk and no extra cadence charge. No creator action advances world time.
- Unarmored Dodge Class = 10 + AGI modifier and base DT = 0. Armor uses 10 + printed Dodge expression + proficiency. Add natural adjustments once and respect stated floors. An N/A armor expression is not a numeric zero. All species can wear every armor. Respect slot conflicts and the printed N/A or None defense.

## Magic and equipment

Use the variable-cost table in Edges, ¶2954–2962 and the printed spell index. Only source-authorized grants open spell choices. Doctor learns Mend Flesh if natural and Spellcraft trained or better. Stable Dweller requires natural casting and Spellcraft or Sorcery training. Choose one eligible basic 1-SP spell. Empty eligible set gives a visible explanation and proceeds. Natural Traveling Magician gets Prestidigitation plus optional extras costing **at most** total SP using printed costs. No training gate on general selection. The two literal zero-cost entries are already granted to that natural Magician. Deduplicate, do not charge or grant twice. Careful Channeler never expands this budget. Later checks use the spell's listed skill against 14 + SP cost. No casting now.

The Magician's separate MWT Loadlight Wand ¶2447–2452 is the lowest-rarity pre-programmed wand, R3. Featherweight ¶3670–3675 has printed cost 1 SP and the device consumes one charge. One installed L TaliCell Micro provides 12 charges. Do not grant personal Featherweight knowledge. No props or prop bag.

**Saddlebags.** Each background grants one [PF2e Backpack, Player Core p. 287](https://2e.aonprd.com/Equipment.aspx?ID=2704), displayed as Saddlebags. One shared capacity of 4 Bulk, first 2 Bulk of actual contents excluded from carried burden. The pack itself is negligible worn, Light carried or stowed. Apply the contents allowance once to items actually inside. Track item ownership separately from containment. No doubling for left/right bags, free global reduction, nested discount or second grant. The samples wear the pack and retain armor, weapons and ammunition outside. At 4 Bulk inside and 3 outside, count 5. Overfilled contents require repacking, never lost inventory.

**Load and movement.** [Bulk limits](https://2e.aonprd.com/Rules.aspx?ID=2153), [Encumbered](https://2e.aonprd.com/Conditions.aspx?ID=70) and [Clumsy](https://2e.aonprd.com/Conditions.aspx?ID=61) apply. Group every loaded and loose unit by caliber, round a partial bundle up to Light once per family. Count ten Light as one Bulk after containment. Soft = 5 + STR modifier, hard = 10 + STR modifier. For Donkey, multiply each base by 1.5 and round each down separately. Then add Pack Hauler (¶482) to both limits for Caravan Driver only, using floor(final whole STR / 4). Finally add 5 to both for Hoarder (¶538) where present. This order was confirmed by the owner on 29 December. Neither bonus grants STR. Preserve the separate conditional penalty in ¶540. Use the same calculation for every draft edit, review, completion, genesis and self projection. Compare whole Bulk. At soft, no penalty. Above soft through hard inclusive, apply clumsy 1 and subtract 10 ft from every Speed with a 5-ft floor. Above hard, refuse completion until repacked or edited. Recompute on edits from unpenalized values. Map Dexterity to AGI. Apply the −1 status penalty once to AGI-based checks and DCs including Dodge, relevant ranged rolls and Reflex equivalents. Keep AGI, action count, DT and training unchanged. The mapped skills are Small Guns, Light Armor and Sneak. Apply to Dodge once even with Light Armor. Use effective Speed for both preview and committed movement.

**Handling.** 1H allows one hand or the mouth. 2H allows two hands or saddle. BS requires saddle use. Applicable Telekinesis permits holding any of these, without changing its printed use. A pony may mount two weapons. No tracked saddle, missing-item gate or phantom grant. Reserve wing slots to Pegasus and Griffon. A Bat Pony can fly without this slot. Only explicit natural attachment restrictions affect other gear. Auto-equip legal items within slots. Keep broken PipBuck nonfunctional. Display ¶2695 as Ordinary Clothes across every grant, retaining one item identity, cost 50, Bulk 1, DT 2 and durability 20.

**Feeds and cost.** Begin at full durability except explicit damage. Grant one feed unless a source count replaces it. Fill the smallest compatible detachable magazines. Keep the installed reference and each spare separately. Fill internal capacity, count cells as items and charges independently. Belts use maximum physical capacity and minimum printed initial load. Extra listed rounds remain loose. Empty shells add zero Bulk. Sum exact lot prices times quantities over the entire purchase, then round up once. Two 1.50-cap darts cost 3. Spend the 800 allowance first, deduct any excess from personal caps and expire unused allowance. No rarity or stock gate on eligible purchases. No automatic water or party funds.

**HVP pricing.** The owner assigns HVP to the Big Gun price schedule. Core ¶1093 Heavy ammo costs 1 cap × rarity per round under ¶1116 and ¶1122–1124. Use 6 caps for 2mm, 7 for 4mm and 8 for .177. Keep power cells separate. Use normal rifle Bulk per ¶1092. Combine loaded and loose rounds within each caliber and count one Light per 20 rounds or part thereof. All three calibers and their dual-feed weapons qualify for Caravan Driver draws.

**Big Guns.** For Mercenary only, the ordinary ≤R4 Big Guns pool is empty. ¶1679–1698 lists LMG prices of 800, 850, 1,050 and 1,150 caps respectively. Grant GLMG545 ¶1679 at 35/35 durability, R6, Bulk 2. Issue one 120-round GLMG545 belt loaded with 30 rounds of 5.45×39 mm, no loose rounds. Use BS handling above. The 75-cap wallet and 800 allowance remain untouched. Ranger's different lowest-rarity rule still selects the R5 Ironshod SAW for Big Guns.

## Grant matrix

Add each catalog kit, its listed ration count and wallet once. Every kit starts with one Saddlebags entry and its bandage lots. Numbers below are one-based Core selectors. A listed alternative means exactly one selection. Numeric examples use the approved feed rules and no unlisted spare rounds.

| ¶ | Background | Distinguishing rule and evidence |
|---|---|---|
| 296 | NLR Citizen | Three free Trained picks replace trade skill, Lore and trade equipment. Keep trade perk context deferred. |
| 302 | Prospector | ¶1455 internal 6 + 24 loose. One random R2 material. |
| 310 | NLR Army Veteran | ¶1554 M1 2×15+60, ¶1564 M2 2×30+60, ¶1502 GMP9 2×30+90, or ¶1586 Pathfinder 5+40. |
| 317 | Tribal | ¶2155 spear and two independent ¶1359 R1–3 lots. |
| 324 | Ranger Errant | Two material type and R2–3 draws. Lowest printed rarity of top weapon skill. Retain objective. |
| 332 | Clear Skies | Pegasus. Small Guns ¶1527 2×30+120 or Energy Weapons ¶1771 one cell installed, four spare. |
| 340 | Sharecropper | ¶2211 Harvest Scythe for farming tool plus original ¶2120 club. |
| 347 | Mail Carrier | ¶1480 10+30. Pending entitlement to three settlements. Empty targets until regional generation, then persist three distinct eligible results atomically without reroll. |
| 354 | Stable Dweller | ¶358 requires different skills for education (Practiced) and upbringing (Trained). The separate Practiced grant and INT slots may repeat either. ¶1286 broken, 10 rations total, no occupational filler or pre-war food. Retain objective. |
| 366 | Chem Addict | Four distinct −2 choices. One uniform eligible withdrawal chem, two doses of that same chem. Only committed world creation rolls 50:50 once per world. |
| 375 | Escaped Slave | ¶2120 club, ¶1293 pin lot and specialty. |
| 384 | Former Slaver | ¶1445 GP9 10+30. No restraints. |
| 393 | Politician’s Child | ¶1480 10+20 and introduction flag only. No letter inventory or automatic access. |
| 402 | Traveling Magician | ¶2447 preloaded wand. Natural spell grants checked separately. |
| 413 | Wasteland Doctor | Four ¶1173 lots, ¶1271 bag and ¶1176 potion. |
| 425 | Legionnaire | Zebra, Practiced Medium Armor and one Trained choice among Small Guns, Melee Weapons, Unarmed. Generic armor draw. ¶1512 2×8+80 or ¶1569 2×20+60. |
| 435 | Mercenary | ¶2715 or ¶2816. Top weapon skill random through R4, with GLMG545 exception above. |
| 446 | Hitmare | Practiced Sneak, Trained Lockpick and one Trained Small Guns or Melee Weapons. Random knife through R4 or pistol with full feed and 30 listed rounds. |
| 457 | Debtor | 10 personal caps, independent goods up to 75, inclusive 1,500–4,000 debt. No creditor identity or collection event. |
| 471 | Quarry Worker | ¶2134 Sledgehammer or eight ¶1907 fragmentation grenades by training. Two R2 Construction Materials. |
| 477 | Caravan Driver | Pack Hauler ¶482 adds floor(whole STR / 4) to both limits after racial scaling. Two independent draws across the item catalog with no rarity ceiling. Parameterized results need validated children. |
| 484 | Roboticist | Two independent ¶1368 R2/R3 picks. Scrap Savant is a specialty. |
| 494 | Street Gangster | ¶2120 club or ¶1480 pistol with 10 loaded and 20 loose. |
| 503 | Enchanter | Practiced Enchanting plus Trained Spellcraft or Repair. Two independent ¶1371 R2/R3 draws and one ¶1368 R2. |

## QA corrections and owner decisions

The [current authority index](https://chatgpt.com/library?file_id=libfile_e24643c41dd48191ba19d9ca731344f0&account_id=personal) records the three 27 December owner decisions. They take precedence over ambiguous printed wording. Keep the original evidence available.

- **Meals.** Only Travel Rations ¶1228 are portable among the meal entries. Consume prepared meals ¶1232–1243 immediately on purchase or crafting. No portable grant, inventory row, pack weight or random draw. Consumption mechanics remain outside creator execution.
- **Elemental ammunition.** Apply ¶1106 to gun ammunition at +25 caps per round. Keep ¶1113 shotgun Elemental at +25%. Both increase rarity by two up to nine. Retain exact base prices and settle the aggregate once.
- **Dart Rifle.** ¶1606 takes all four types. Validate each selected load against ¶1429/1431/1433/1435. Preserve its choice and receipt, loaded and loose counts per type. Aggregate the family once for Bulk. No default, no automatic free assortment.
- **Debtor.** ¶469 gives an independent grant of zero through 75 caps. Select positive whole lots from pools.debtorGoods. Round the exact grant sum up once and reject excess even when the wallet or allowance could cover it. Keep grant lots in inventory with their origin, separate from any paid lots. Never convert unused grant to money. Remove invalid origin choices on background change and reuse the valid debt receipt on restoration. No new debt draw on editing goods.

## Review boundary

Review the immutable starter and offer optional local edition 1 save, reversible archive and explicit selection. If declined, issue one private, one-time starter with same-tab recovery on verified retry. Warn of loss on tab closure. Consume only on successful campaign commit. Preserve the verified embedded starter with no implicit encyclopedia entry. No merge, hard deletion, silent upgrade or external transfer. Preserve old 013 behavior.

Bind the selected main to WORLD v0.2 Mountainhoof Outpost West, Region 2 R2-SE, 299 AEW day 1 at 08:00. Use the bounded Route 70 excerpt, 15 × 11 five-foot cells, visitor c12.05 and unnamed customs MP c08.05. At c09.05 permit “Who runs this crossing?” with the existing 600-second exchange. Do not grant access, fees, rewards, affiliation, map knowledge or quests. Recheck any revised geometry. The catalog pins the reviewed WORLD input and Edges supplies route expectations.

Run python3 WWTRPG-014-A-RULES-Check-v0.3.3.py beside Catalog, Graph and Vectors. These are projections, not the 02 serializer. Positive inputs include synthetic worker receipts and draft choices, never a client write shape. Negatives replace complete input fields. Each sample build uses the corresponding kit. All 24 backgrounds have representative paths. The oracle uses selected branches and a small purchase test set. It does not execute every item, trait interaction, inventory move, body check, random distribution or persistence scenario. Learnable spell and merchandise indices are separate from implementation readiness. Use 06 independent acceptance against the eventual exact contract.
