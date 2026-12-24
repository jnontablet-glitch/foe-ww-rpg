# WWTRPG-012-B2 · Integration agreement proposed to 04

24 December 2026 · 02 Technical Lead → 04 Interface & Visualization, 01 Production

**04 owns the player.** Start task/012-b2-ui from [accepted B1](https://chatgpt.com/library?file_id=libfile_99d2c2e7c9908191bb360fc5c2ec4712&account_id=personal) commit a6832a6fd303840ec136b5033e53387447bd0a5d. Keep changes additive in dedicated player, tests and documentation paths. Leave integration012/ to 02. No edits to B1, existing apps, shared code, pins or lockfile. Return a Git bundle with the exact branch tip, tree, build instructions, asset list, actual browser evidence and 04 handoff. 02 will review and merge that exact tip.

## Standalone layout

Paperweight is the root index.html. Make Last Dispatch a clearly labeled link to ./last-dispatch/index.html on the same origin. Keep the legacy manual-save explanation separate from Paperweight automatic commits. Use relative URLs that work below a path prefix. No origin-wide clearing, promotion, import or migration.

02 supplies ./entry.mjs, ./worker.mjs and ./locale.json from the exact B1 build, plus the unchanged client.mjs helper if needed. Create a dedicated module worker at ./entry.mjs relative to the player document. Its relative requests must stay beside that entry. Only the worker reads the locale. Do not bundle the worker into UI code. The inspector, tests, gameplay model, private state and fixtures stay outside the playable package. Supply the player output in a directory with an index and local assets. If already using different paths, report the exact layout to 02 for packaging reconciliation.

## Actual B1 transport

- Send a fresh MessageChannel port with each message. Create, load, recover and export use structured controls. The first three return session. Follow with a separate JSON-string View containing version ww12.wire.1, session and op only. Export returns verified records for download. No import is supported.
- Send wire operations as JSON strings. Hold the exact serialized write until acknowledged. Match the active session, load epoch, operation generation and request ID. On lost acknowledgment retry that same envelope. An accepted retry supplies the original receipt and latest frame with no repeated effects.
- On a current invalidating refusal, discard obsolete selection, menus, queued activations and paths. Fetch a fresh View, check its generation and revision and focus the current @ or map. Require explicit reselection. Suppress superseded responses. Keep Read separate from substantive Talk. Never auto-walk or auto-open. Show +10 min for eligible closure. No absolute forecast field exists.
- Provide a deliberate way to resume a known local session. Store only player-owned resume metadata in a separate namespace. The engine offers no session enumeration. Recovery copies a verified prefix to another session and preserves the source. No raw record viewer, inspector or fault controls in the player.

Deliver mouse and keyboard runs plus actual screenshots for the registered B2 cases. Report discrepancies before changing any shared contract. 02 supplies combined standalone and QA checkpoint after receipt. No staging or public deployment.
