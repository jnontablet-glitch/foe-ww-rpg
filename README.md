# Wasteland West · WWTRPG-014-B2

The root deployment build opens the character creator and local campaign menu. Start a campaign to explore Mountainhoof. This branch is an integrated review candidate. Production manages acceptance and official releases separately.

## Cloudflare Pages

| Setting | Value |
|---|---|
| Git branch for this build | `task/014-b2-exploration` |
| Framework preset | None |
| Root directory | Leave blank for repository root |
| Build command | `npm run build` |
| Build output directory | `dist/browser` |
| Node | `24.24.0` from .nvmrc |

Keep automatic dependency installation enabled, including development dependencies. No Functions or separate worker deployment is needed. If automatic installation is disabled use `npm ci --include=dev && npm run build`. Deploy a fresh build of the selected commit. A retry of an earlier deployment can still use that earlier checkout. Check the short commit on the home screen and the full commit in `/build.json` against the deployment record. Use the branch preview URL for review if the production branch is different.

Serve only the output directory. Its root index launches the player. The module worker includes the verified game data. The build stages the accepted visibility source and creates the player in a fresh directory before replacing the previous output. Pages response headers request revalidation of stable filenames. The build reads CF_PAGES_COMMIT_SHA or Git HEAD and rejects inconsistent revision metadata.

## Local verification

Use a clean checkout, Node 24.24.0 and npm 11.21.3. Run from the repository root.

```sh
npm ci --include=dev
npm run build
npm run test:e2e
npm run preview
```

Open the loopback URL printed by preview. Use a new browser profile or a dedicated origin for testing. Saves belong to their browser origin and release. A new preview URL can have different local records. Keep older builds available for their own saves.

The deployment test verifies the player against the TECH v0.3 worker and UI v0.3 asset pins, serves the output at / and opens character creation in Chromium. Set CHROME_BIN to override the bundled Linux browser. Update the test pins only after reviewing a new player checkpoint. The full field test is tests/player014/field.py. It needs Python Playwright and accepts the built directory, an evidence directory and a Chromium executable.

## Historical examples

The repository-level Vite HTML entries belong to the [006 Rail Depot demonstration](docs/006-README.md). Use `npm run build:006`, `npm run test:006` and `npm run preview:006` for that isolated output in `dist/legacy-006`. Neither the historical editor nor the demo is part of the Pages build.
