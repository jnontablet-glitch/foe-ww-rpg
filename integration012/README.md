# WWTRPG-012-B2 · 02 build preparation

24 December 2026 · Pre-integration only. This branch contains the accepted B1 plus 02 packaging and testing files. It has no Paperweight player and is ineligible for deployment or B2 acceptance.

## Clean verification

Use Python 3.11+, Linux x64, Git, Node 24.24.0, npm 11.21.3 and the locked dependencies. In a fresh clone of task/012-b2 run the following from the repository root. Keep output outside the checkout.

~~~sh
npm ci --prefer-offline --no-audit --no-fund
python3 integration012/package.py ../stage --preflight
(cd ../stage/site && sha256sum --quiet -c ../ASSETS.sha256)
node integration012/smoke.mjs ../stage/site
~~~

The script checks the baseline commit, tree and ancestry, all nine source pins, all nine B1 build files and all four legacy files. It stages the frozen transport and legacy entry without copying the inspector or test interface. Preflight deliberately omits root index.html and cannot produce a player archive. The smoke test supplies a blank document in its temporary server and uses the real B1 worker and the accepted Last Dispatch interface. The document is absent from stage. Tested mount paths are / and /nested/ww/. These checks do not exercise the specialist UI.

## On receipt of 04

1. Verify 04 archive and manifest hashes, bundle integrity, branch task/012-b2-ui, commit and tree. Inspect changed paths relative to exact B1. Confirm player-only scope and frozen paths, no unapproved engine edits, test data, external dependencies, raw locale access or generated mechanical state. Reproduce the UI build and compare its assets to the specialist submission.
2. Fetch only the confirmed branch from that local bundle. Merge the exact reviewed tip into task/012-b2 with ancestry retained. Review any discrepancy before proceeding. Player paths and build command depend on the actual handoff.
3. From a fresh checkout, rebuild 04 output, then invoke package.py with a fresh destination, --ui pointing to the compiled player-only directory, --tip with the full 04 commit and repeated --allow arguments for the reviewed source directories. The assembled archive always derives B1 worker and legacy assets from the frozen builds. Require a matching UI entry, correct relative paths and a clearly labeled legacy choice.
4. Rerun smoke.mjs against the extracted directory and perform player-specific pointer, keyboard, clock, route, focus, reload, retry, fault and compatibility checks. Rebuild independently and compare asset bytes. Freeze the combined bundle, player archive, hashes, evidence, commands and handoff for 06 and 01. Only 01 may authorize staging.
