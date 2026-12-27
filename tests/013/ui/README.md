# 04 to 02 · 013-B reader check

Base 9b1bd2df142f4f0554d37bf36c3e1c71a266de24. TECH v0.3, UI v0.2. The shell keeps its five existing assets. Changes are confined to player013/player.mjs, player013/terminal.css and this test directory. No new runtime imports, request types or per-character storage.

## Integrated run for 02

From the installed checkout root on Linux with Node 24 and locked dependencies, supply the absolute directory containing the integrated index.html. The test harness serves the directory at a private loopback path in a fresh Chromium profile. Use a disposable output directory.

~~~sh
node tests/013/ui/frames.mjs
node tests/013/ui/browser.mjs /absolute/site /tmp/inspection-integrated
~~~

The first script tests isolated reader functions with the ten derived frames provided in the UI base. It uses no engine and exercises frame replacement, stale actors, an equal-revision sibling, invalid fields and bindings, a constructed blocked status and literal long text. The second uses the worker supplied at the site, counts all Worker.postMessage calls and captures replies without altering them. It exercises mouse and keyboard, focus, two replies, spent topics, reload, sight loss and return. It writes captures, selected accessibility snapshots and inspection.json. A process failure overrides any partial evidence. The site label is informational. Verify the actual build hashes separately.

## UI development reproduction only

~~~sh
node tests/013/ui/stage.mjs /tmp/unused-reader-site
node tests/013/ui/browser.mjs /tmp/unused-reader-site /tmp/reader-check
node tests/012-c/layout.mjs /tmp/unused-reader-site /tmp/reader-layout
node tests/012-c/circuits.mjs /tmp/unused-reader-site /tmp/reader-circuits
~~~

stage.mjs requires a new destination. It builds a disposable C worker with a test-only bridge for version and audience. No 013 engine or transfer validation is exercised. Never package this stage or the test directory. The inherited layout and circuit scripts label the player as actual because they drive the browser. Here their worker is still the C bridge.

## Stable entry points

- #status opens self inspection. With the map focused at @ press Enter, then Enter on Status. If an object shares the cell select the Status button explicitly.
- Select a visible resident via the map or #targets button. The menu button #menu .look has accessible name Inspect followed by the public name. From spawn press ArrowRight four times, then Enter, Tab, Enter. The primary approach or question retains first focus. When no action is offered Inspect has first focus.
- #inspection[open] is a native modal with heading #inspection-name. #inspection section scrolls separately. Tab and Shift+Tab cycle between the body and Close. Escape, Close or a click on the backdrop dismisses the card only. Escape again dismisses the action menu. The opener retains focus while current.
- Opening or closing sends zero requests, including Select. A view replacement clears the dialog and invalidates old controls. In a future new view path call reader.clear() before invalidation and reader.bind(f) on adoption. The local campaign key remains under Campaign → Local key & recovery.

02 still must compare hidden-data variants across worker bytes, DOM, logs and accessibility, verify actor Select parity, exercise real pending routes, session forks, recovery, faults, persistence and legacy readers, and complete the full approved preflight. This check cannot certify T06-browser, T06-private or T07 by itself.
