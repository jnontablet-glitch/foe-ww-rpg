# 012-B2 · Integrated Paperweight player

Use Node 24.24.0, npm 11.21.3, Python 3.11+, Bash and Git on Linux x64. Use a fresh clone on task/012-b2 and a fresh sibling destination. The UI is the three reviewed files from 04. No transpilation or game content edits. COORDINATION.md records the earlier packaging proposal. The integrated player does not need client.mjs.

~~~sh
npm ci --prefer-offline --no-audit --no-fund
python3 integration012/package.py ../candidate --ui player012 --tip 2b083527c9bfbe8f41f530e369d44252c038cd77 --allow player012 --allow tests/012-ui
(cd ../candidate/extracted && sha256sum --quiet -c ../ASSETS.sha256)
node integration012/standalone.mjs ../candidate/extracted
node integration012/smoke.mjs ../candidate/extracted
bash integration012/extracted.sh ../candidate/extracted ../screens
python3 -m http.server 8120 --bind 127.0.0.1 --directory ../candidate/extracted
~~~

Open http://127.0.0.1:8120/ in a local test profile. Paperweight saves committed actions automatically. Last Dispatch is linked from Campaign and retains its own manual save and recovery. Keep the same host, protocol, port and profile to test persistence. The static package is for private QA on a local HTTP server. No live deployment or public hosting authorization.

The package builder verifies branch ancestry, source scope, all nine frozen source inputs, all nine B1 build hashes, three UI hashes and four legacy assets. It emits deterministic player.zip plus sibling manifest and extraction. Only the worker retrieves locale.json. The inspector and raw test data are excluded.

standalone.mjs uses only extracted assets on a temporary loopback server. It exercises actual player navigation, stale refresh, two tabs, retries and legacy coexistence. smoke.mjs serves a blank test transport page and accepted B1 client helper in memory, testing the actual worker and legacy reader. Neither test helper ships. extracted.sh maps the unmodified 04 test server to the six extracted Paperweight files. Test-only setup uses frozen evidence and actual worker operations. See tests/012-ui/README.md for the manual walkthrough. Test servers use separate ephemeral ports. No user profile is required.
