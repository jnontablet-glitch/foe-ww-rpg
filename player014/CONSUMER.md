# 015-A client contract · v0.1

The active type declarations are in [creator.d.ts](../core014/creator.d.ts). Use connect() from the built transport and the existing creator and play channels. Creator uses ww15.creator.1 and play uses ww15.play.1. The browser database is ww15-creator-v1. The 014 reader and its declarations remain in the pinned parent. Keep all display output as text.

## Draft changes

Use the current draft and revision for every Propose. Send a complete choices snapshot or a point step. Keep one edit in flight. Bind controls to the returned slots. Immediately Replace an ordinary applicable change with no dependent losses. Show removals for review and offer Discard. An ineligible or unaffordable proposal cannot commit. Keep explicit confirmation for finalization. Never predict a draw or replace an uncertain transaction with a new request. Recover the pending command through the transport. On stale state, Resume and reselect.

Render stock from purchase and debtor slots separately. Keep the exact option key. Each buy quantity is the desired total in lots. Use detail.lot and detail.unit to identify the sale unit. Render unitPrice when known, cartQuotes for complete lines, settlement for the combined charge and budgets for the independent grant and cash scopes. An incomplete child choice can leave a price pending. Use the supplied category, description and compatible labels. Spells expose action, frequency, skill, school via category, and source description. No label parsing. Stock availability here means eligibility in character creation. There is no simulated shop inventory.

Open quantity on selection. Cancel closes locally. Confirm once with a positive integer in the slot bounds, observing the option maximum if supplied. Remove deletes the pick. The engine is authoritative for aggregate affordability, inventory and capacity. Never issue or refund an item client-side. A purchase is part of the draft until completion.

## Feeds

Load-stage pack slots named fill.* and install.* use worker-generated keys. Quantity means rounds from the selected loose lot. A changed quantity replaces the earlier transfer. Clearing the choice returns the rounds. An installation selection replaces the default magazine. The empty option removes it while preserving its contents. Clear an existing mount before assigning its shell elsewhere. Mounts, empty containers and loose balances are distinct. Use ordinal, installed and powerCell to follow references. A feed retains actual variant balances. No firing order, consumption, shop transfer or campaign reload mechanic is implied.

## UI sound

Use one createAudio() instance from transport.mjs. Await ready for settings, unlock on a trusted gesture, then play(event, requestId, category). The default map supports focus, page, confirm, cancel, add and remove plus ammo overrides for add and remove. Trigger a single cue from the successful Replace result. Never play a transaction cue for a refusal, Discard, stale result, recovered command or rerender. Keep navigation cues tied to deliberate interaction. The adapter gates transactions by request ID and throttles focus. Missing cues are silent. No timer, gameplay effect, audio fallback or network lookup is involved.

Use settings(volume, mute), state(), replace(file) and replace(null). The pack is a local ZIP with PCM WAVs. Replacement names at its root are focus.wav, page.wav, confirm.wav, cancel.wav, add.wav, remove.wav, add.ammo.wav and remove.ammo.wav. Partial packs work. Select one mapping per event. Stored or deflated files, up to 32 MiB per archive, 512 entries, 512 KiB per selected cue, one or two channels, up to 48 kHz and four seconds. No archive comment. Only validated mapped cues enter the separate ww.client.sounds store. Old pack survives failed replacement. UI gain is separate from campaign state.

04 owns final layout and cue selection. Preserve the controls, API calls, error handling, and dynamic build label in the technical preview. Re-pin reviewed output after combining. The public build includes no sound assets.
