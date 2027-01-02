# 015-B client contract · v0.2

The active type declarations are in [creator.d.ts](../core014/creator.d.ts). Use connect() from the built transport and the existing creator and play channels. Creator uses ww15.creator.1 and play uses ww15.play.1. The browser database is ww15-creator-v5. The 014 reader and its declarations remain in the pinned parent. Keep all display output as text.

## Draft changes

Use the current draft and revision for every Propose. Send a complete choices snapshot or a point step. Keep one edit in flight. Bind controls to the returned slots. Immediately Replace an ordinary applicable change and show dependent removals. Offer Discard for rejected changes. An ineligible or unaffordable proposal cannot commit. Keep explicit confirmation for finalization. Never predict a draw or replace an uncertain transaction with a new request. Recover the pending command through the transport. On stale state, Resume and reselect.

Render stock from purchase and debtor slots separately. Keep the exact option key. Each buy quantity is the desired total in lots. Use info.lot and info.unit to identify the sale unit. Render unitPrice when known, cartQuotes for complete lines, settlement for the combined charge and budgets for the independent grant and cash scopes. An incomplete child choice can leave a price pending. Use the supplied category, description and compatible labels. Spells expose action, frequency, skill, school via category, and source description. No label parsing. Stock availability here means eligibility in character creation. There is no simulated shop inventory.

Open quantity on selection. Cancel closes locally. Confirm once with a positive integer in the slot bounds, observing the option maximum if supplied. Remove deletes the pick. The engine is authoritative for aggregate affordability, inventory and capacity. Never issue or refund an item client-side. A purchase is part of the draft until completion.

## Feeds

Load-stage pack slots named fill.* and install.* use worker-generated keys. Quantity means rounds from the selected loose lot. A changed quantity replaces the earlier transfer. Clearing the choice returns the rounds. An installation selection replaces the default magazine. The empty option removes it while preserving its contents. Clear an existing mount before assigning its shell elsewhere. Mounts, empty containers and loose balances are distinct. Use ordinal, installed and powerCell to follow references. A feed retains actual variant balances. No firing order, consumption, shop transfer or campaign reload mechanic is implied.

## Training and test characters

Use the skillPool rows for legal edits. Send the projected skill step through Propose and Replace. Only discretionary points are refundable. Unspent points shown at review are forfeited on Complete. The transport fills static purchase and spell details from its release-bound table. Always use the built transport. The worker verifies and persists the underlying choices independently.

Test actors occupy eight cells in this edition. Only visible, reachable actors include testDialogue. Questions and sheet navigation are read-only. Discard previous projections on movement. The v4 database and earlier readers stay with their pinned builds.

## Media

The build copies content-addressed assets from the reviewed manifest. Interface cues decode once at startup. Music streams after a permitted gesture. Use wwAudio for ui and gameplay settings and wwMusic for music. The Soundroom test modes do not send gameplay requests. Future area and combat state can be supplied through observe({area, list, combat}). Unassigned lists stay silent.

## Bounded field observation

The ordinary View command remains available for the original single-floor reader. Send View with session and base (null initially, then the last applied page token) for a windowed observation. Choices, inspection, door, clock and actors remain authoritative. In this mode terrain is empty and page carries all known ground in the current window. Apply only a matching base or a null-base reset. Keep just the live directory and replace changed chunks. Every refresh creates new action handles. Never dispatch a move on pointer release after dragging.

Each observation is bound to the selected campaign, floor and revision. An 8 by 8 window of 16 by 16 chunks contains at most 16,384 positions. Each chunk holds 256 single-unit terrain glyphs and 256 fog codes in row-major order. Code 0 is unknown and carries a blank, 1 is remembered and 2 is visible. A token identifies this presentation snapshot only. Read-only terrain requests take integer camera x and y and the exact base token. They read the last displayed snapshot without generating actions, rerunning sight, advancing time or touching storage. A mismatched page requires refresh. Only the active floor is exposed. Do not use the original flat projection for generated maps.

The display has one viewport canvas with a backing scale up to 2. Ground and fog cache up to 12 MiB of nominal RGBA surfaces for a large view. Actors, doors and path, cursor and hover marks draw independently. Only mapped cells respond to a tap. Hold Shift with an arrow to pan, R to center, or use a captured drag of at least six CSS pixels. A prior sound installation may require one reimport for the new event assignments.
