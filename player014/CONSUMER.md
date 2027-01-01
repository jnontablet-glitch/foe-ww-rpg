# 015-A client contract · v0.3

The active type declarations are in [creator.d.ts](../core014/creator.d.ts). Use connect() from the built transport and the existing creator and play channels. Creator uses ww15.creator.1 and play uses ww15.play.1. The browser database is ww15-creator-v2. The 014 reader and its declarations remain in the pinned parent. Keep all display output as text.

## Draft changes

Use the current draft and revision for every Propose. Send a complete choices snapshot or a point step. Keep one edit in flight. Bind controls to the returned slots. Immediately Replace an ordinary applicable change and show dependent removals. Offer Discard for rejected changes. An ineligible or unaffordable proposal cannot commit. Keep explicit confirmation for finalization. Never predict a draw or replace an uncertain transaction with a new request. Recover the pending command through the transport. On stale state, Resume and reselect.

Render stock from purchase and debtor slots separately. Keep the exact option key. Each buy quantity is the desired total in lots. Use info.lot and info.unit to identify the sale unit. Render unitPrice when known, cartQuotes for complete lines, settlement for the combined charge and budgets for the independent grant and cash scopes. An incomplete child choice can leave a price pending. Use the supplied category, description and compatible labels. Spells expose action, frequency, skill, school via category, and source description. No label parsing. Stock availability here means eligibility in character creation. There is no simulated shop inventory.

Open quantity on selection. Cancel closes locally. Confirm once with a positive integer in the slot bounds, observing the option maximum if supplied. Remove deletes the pick. The engine is authoritative for aggregate affordability, inventory and capacity. Never issue or refund an item client-side. A purchase is part of the draft until completion.

## Feeds

Load-stage pack slots named fill.* and install.* use worker-generated keys. Quantity means rounds from the selected loose lot. A changed quantity replaces the earlier transfer. Clearing the choice returns the rounds. An installation selection replaces the default magazine. The empty option removes it while preserving its contents. Clear an existing mount before assigning its shell elsewhere. Mounts, empty containers and loose balances are distinct. Use ordinal, installed and powerCell to follow references. A feed retains actual variant balances. No firing order, consumption, shop transfer or campaign reload mechanic is implied.

## UI sound

The terminal creates a single wwAudio via the transport before boot. The client listens to trusted gestures. Call play(event, category, receipt) for successful item changes with an opaque request ID. Do not re-emit after recovery, rejection or rerender. A notice is distinct from a successful transaction. Keyboard focus and navigation are throttled at 110 ms. Install and reopen prime all mapped variants before ready resolves. Playback schedules up to two sources with no decoding or fetching. Each decoded bank is capped at 16 MiB of PCM, with one temporary replacement bank during validation. Gains use the hottest 20 ms RMS, capped at 2× and 0.44 peak per voice. The first trusted gesture resumes suspended output. No hover, game timer or network audio.

Use status(), settings(bus), set(bus, {volume, muted}), install(file) and clear(). UI and gameplay have separate settings. Only the UI bus plays. The sound pack is a local ZIP with PCM WAVs. Name replacement files after an event. Supported stems are focus, navigate, confirm, select, cancel, page, notice, item.acquire and item.remove. Append .apparel, .smallArms, .heavyArms or .melee to an item event for specialized effects. Up to four variants can use suffixes like _01 and _02, in archive order. For example, item.acquire.apparel_01.wav. The importer also understands tagged menu and item audio. Missing events are silent and absent category overrides fall back to the corresponding generic item cue.

Stored or deflated files, up to 32 MiB per archive, 512 entries, 512 KiB per selected cue, one or two channels, up to 48 kHz and four seconds. No archive comment. Only validated mapped cues enter the separate ww.client.cues.v1 database. The old pack survives failed replacement. No audio recordings accompany the public game.


A host may supply an authorized ZIP Blob to createAudio(blob) before loading the terminal and assign the service to globalThis.wwAudio. A saved local pack overrides that default. Explicit removal records a silent preference. The public Pages build has no bundled recordings. Existing local audio choices persist on the same origin. The v0.3 compiler changes the release ID, so gameplay uses separate v2 storage, lock and pending command keys. Return to the original build and origin for v0.2 saves. There is no automatic migration.
