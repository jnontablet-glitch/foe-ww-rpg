# Last Dispatch · World and Content · WWTRPG-010 B2

Review candidate for 02, 06 and 01 · 23 December 2026 · Noncanonical, 299 AEW

## Carbon Copy at the counter

> Two dispatch pouches on the shelf in the sorting annex, east through the yard door. Mine’s the one with the red wax seal. Leave the plain cord one where it is. Bring mine back here to the counter and I’ll pay you 20 caps.

This text replaces only quest.request on the respective B1 templates. The first sentence gives the route, the second and third distinguish the matching names and the last gives the return point and price. The reference to plain cord is the clerk’s instruction. Actual object handles appear at the shelf. All state changes and player options come from B1.

## Build registration

Use content/modules/last-dispatch/. Only standard.json or exact.json enters a campaign. Both are canonical UTF-8 local-module-1 with no trailing newline. The catalog is a separate reviewed build input. The test catalog in tests/b1 is unchanged and rejects these bytes. B2 uses the publication procedure in docs/b1/contracts.md. Only 02 can wire the reviewed pair into B3 once 01 accepts it. No import-provided trust, dynamic registration, mutable drafts or save migration. Older test saves require their original build pins.

| Artifact | Version | Clerk caps | SHA-256 |
|---|---|---:|---|
| standard.json | 0.2.0 | 40 | 278f993cea4ca4afa776411be90292f0702fca35f0b63156c12ff17776a9b002 |
| exact.json | 0.2.0-qa.exact | 20 | 31edc4172b6dc408ef061bdcb64cb7904f873da8cd6b4c9d7cd5fd0e8342602e |

S1 manifest 67454c76681c0c1ec7dfeb003c2b3136f1c4058785e6ed2827784d2f6df986c9. Rules ww:depot-evidence 0.3, digest 7055798e4bd95e51584f8acf3866071642e560b3be35c73b2bcafc847b217b1f. Brass Key uses people:brass revision 1. A 20-cap reserve at acceptance leaves balances unchanged until handoff.

## Reference route

| State | Action and resulting position | Elapsed seconds |
|---|---|---:|
| W0 | Meet Carbon Copy at x0 | 0 |
| W1 | Accept and reserve at x0 | 600 |
| W2 | Walk east to x6 | 600 |
| W3 | Open the cleared door | 600 |
| W4 | Reach x12, observe both marks | 600 |
| W5 | Take the red wax pouch | 600 |
| W6 | Return through the open door to x6 | 600 |
| beforeClose | Reach x0 with annex activity still bound | 600 |
| W7 | Close retrieval, process one quiet check | 1200 |
| W8 | Deliver to Carbon Copy, receive 20 caps | 1800 |

The four walk segments total 120 ft. Distance resets at closure. The underlying door is bidirectional. The fixture permits only eastward progress before pickup and westward progress after it. Each of the three primaries closes its own round. Face 1 checks the empty roster once, face 12 skips it. Neither spawns a resident. A goes to Carbon Copy and B stays on the shelf. One receipt, credit, claim and payment leave Brass Key with 27 and the clerk with 20 or 0.

## Reproduce

Use Node 24.24.0, npm 11.21.3 and the locked Chromium helper on Linux. From the candidate clone run these commands.

~~~sh
npm ci
npm run build
node tests/b2-world/publish.mjs
node tests/b2-world/review.mjs
git status --porcelain
~~~

Optional byte regeneration uses node tests/b2-world/publish.mjs --write followed by git diff --exit-code. The test verifies the frozen template pins and round trips, then checks the separate negative copies in tests/b2-world/invalid. Each variant gets N27 funds 19, N28 missing crossing, N29 duplicate object identity and N30 zero parcel slots. Never ship these controls.

The review script uses a temporary directory under dist. It copies the original B1 worker, client, engine and legacy build. It binds the proposed catalog and its two modules at build time. Only the temporary browser test driver receives fixed seed selection, start checks and capture assertions. No production code changes. Both fresh starts are tested. Deterministic paths import genuine revision-zero saves using seeds 1972 and 1757. Each path compares headless and Chromium exports with the S1 oracle, replays every prefix and checks the filtered views. The B1 harness exercises actual IndexedDB, clean-profile transfer, recovery, competing saves, legacy slots and a GMK draft. Results default to dist/world-evidence. UUIDs, ports and screenshots can vary. No B2 UI or integrated playability claim.
