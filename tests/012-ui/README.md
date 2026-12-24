# 04 · Paperweight player

This branch adds three uncompiled assets in player012 and a browser test here. Only 02 assembles the release. Copy the contents of player012 to the player root beside B1 entry.mjs, worker.mjs and locale.json. Keep Last Dispatch at ./last-dispatch/index.html. No client helper, lockfile changes, import, standalone inspector or release of development tests. Serve below the same origin over HTTP. A file URL cannot run the worker.

## Local reproduction

Use the B1 Linux toolchain with Node 24.24 and its pinned npm dependencies. From the checkout root run the following.

~~~sh
npm ci --prefer-offline --no-audit --no-fund
node sandbox012/build.mjs
node tests/012-ui/player.mjs /tmp/ww12-check
VISITS=1 node tests/012-ui/player.mjs /tmp/ww12-visits
~~~

The harness serves six files on loopback below /local/ and drives real Chromium with the B1 worker. Only tests read editorial legs. The default pass runs the three desktop sizes, the 480 ft forward circuit by mouse and reverse by keyboard, plus additional cases. VISITS adds the three conversations in each direction. For a manual run, copy the same six files to an empty scratch directory and serve it with python3 -m http.server 8188 --bind 127.0.0.1 --directory followed by that directory. The legacy link requires 02's combined package.

## Walkthrough

| Goal | Pointer | Keyboard |
|---|---|---|
| Start | New campaign | Tab to New campaign and press Enter |
| Plan | Select F, then Preview approach | From @ press Right four times, Enter to select F, Enter to preview |
| Inspect the preview | Check the three-step 15 ft walk. Dismiss with × | Escape clears the preview. Select again or Enter on Walk to commit |
| Talk | After walking, select F again and ask about the scales | Right once from @, Enter, then Enter on the first question. Tab cycles questions and dismiss |
| Leave and reread | Leave, Notebook, choose Fair Weight | Escape, Tab to Notebook, Enter and choose a fact |
| Close | End round, confirm +10 min | Tab to End round. Enter, then Enter on the confirmation |
| Move the camera | Drag to pan, wheel to zoom, Center to return | Arrows follow visible cells. Plus and minus zoom. R recenters |
| Visit the loading door | From a fresh start zoom out three times. Walk to (5,10), (13,10), (15,10). Select + and Open | Minus three times. Up six, Enter to preview and Enter to walk. Repeat east eight then east two. Tab to Loading door and press Enter twice |
| Resume | Reload, select a local campaign and Resume | Tab to the campaign list, choose with arrows and activate Resume |
| Resolve a pause | End round, then review and confirm remaining walk or cancel route | Tab to each named control. Enter confirms the selected action. Escape never cancels a saved route |
| Archive or recover | Campaign offers verified export. Local key & recovery copies a verified prefix to a new campaign | Tab to Campaign. Open the details with Space, enter the local key and change count, then choose recovery |

For either full circuit use the tour or reverse sightLimitedLegs from the frozen WORLD evidence. Stop at (14,5) and (25,4) within their legs before continuing, keeping all repeated steps. Approach Fair Weight at (8,16) once. Select Blue Carbon east of (14,5) and Line Feed south of (25,4). Choose one question per resident, leave and close after each exchange. Expect three notebook entries, 08:30 and a return to (5,16). The movement-only variant leaves 2,520 ft at 08:00.

## Boundaries

The test setup uses independent worker writes to reach 2,990 ft used and to reach the final minute interval before midnight. The UI then walks, pauses, resumes, cancels or closes normally. Two tests intercept replies outside the application to delay a preview and replace a commit acknowledgment with an unmatched ID. No timing hooks, hardcoded paths or worker access through a debug interface are packaged. Verified export is private. Recovery does not overwrite the original. A local resume list holds only IDs, timestamps from the campaign clock and saved change numbers.

02 owns the combined standalone package, frozen dependency comparison and legacy link. 06 owns independent regression, fault and integration coverage. Browser results here apply to the tested Chromium and isolated player only.
