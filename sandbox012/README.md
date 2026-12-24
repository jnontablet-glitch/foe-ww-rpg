# 012-B1 · Paperweight engine

Internal QA target. No player UI or public deployment. Node 24.24.0 and npm 11.21.3 with the repository lockfile on Linux x64. Run from repository root.

```sh
npm ci --prefer-offline --no-audit --no-fund
npm test
npm run build
node tests/b1/build.mjs
node apps/dispatch/build.mjs
bash sandbox012/verify.sh
python3 -m http.server 8120 --bind 127.0.0.1 --directory sandbox012/dist
```

Open http://127.0.0.1:8120/ in a Chromium test profile. To build only this worker and its inspector, run `node sandbox012/build.mjs` after dependency installation. The long 4,096-write probe runs last. A custom first argument to verify.sh directs evidence outside dist. Tests use the pinned Playwright and packaged Chromium. Serve only sandbox012/dist on loopback, never use the file scheme. The private locale, save exports and test evidence contain undisclosed data.

## Inspection

Click Create. Copy session for later Load. View displays the public frame. Edit the JSON box to send one operation. Example procedure for Fair Weight follows.

1. Keep version and session. Set op to Preview, expectedRevision to the frame revision, actor to frame.actor and approach to Fair Weight’s current handle. Send.
2. Replace op with Walk, remove approach, set path to result.path and add a new requestId of 32 lowercase hexadecimal characters. Send once. Exact retries keep the entire envelope unchanged.
3. Use the returned frame's actor, revision and new Fair Weight handle. Choose an offered topic. Send Talk with target, topic and a new requestId. Inspect the earned notebook fact. Send CloseRound with fresh envelope fields only. The display advances to 08:10. A fresh View after Load issues new handles.
4. Recovery requires the original session and an explicit verified journal prefix revision. Recovery creates a new session, never repairs the source in place. Verified export is an offline private record set. There is no portable import or automatic recovery. Keep Last Dispatch in its original entry.

## Boundaries

The worker takes one MessagePort per message. Structured control messages create, load, recover or export a session on its private local channel. Wire messages are strict JSON strings. The active worker binds one session at a time. Every operation is queued. Session possession on this local channel is the authority boundary. This is a same-origin local proof, with no remote login service. The inspector is a diagnostic client. Its JSON editor parses before sending. Use the raw worker channel for malformed-byte controls.

The frozen folder contains the exact normalized locale, reviewed planning pins, specification, S04 oracle and nine source inputs. Only the allowed locale bytes are built into the content path. No dynamic module loading, authoring data evaluation or synthetic handles enter gameplay. build.mjs hashes the bundled worker implementation, separately bundled reducer and no-draw RNG descriptor, then embeds pins in the entry module outside the hashed implementation. The native and compiled runs use the same raw reader and direct pure-function controls. The compiled session driver uses the bundled engine. Browser tests exercise the shipped worker via its real entry, with a test-only IndexedDB abort wrapper in the fault case. No test control exists in the production worker.

The save journal uses one record per accepted write with a canonical request digest, resolved command, prior chain, state digests and receipt. Head, snapshots and journal change in one strict IndexedDB transaction. SHA-256 checks detect divergence and pin mismatches, without claiming protection against a malicious local profile owner. A stale read or competing CAS cannot award the same effect twice. Replay starts at genesis and checks the complete journal. Physical quota may be lower than the 64 MiB logical cap. A quota abort cannot guarantee future writes, but preserves the last durable state.

A2 binding and inherited regressions are separate from the new engine. Synthetic S04, near-limit and modified hidden-world probes live in tests only. They do not authorize alternate locale inputs. Real UI interaction, focus, screen layout, B2 integration and live staging remain outside this checkpoint.
