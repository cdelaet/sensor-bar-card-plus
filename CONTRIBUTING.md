# Contributing

Thanks for helping improve Sensor Bar Card Plus. For user-facing behavior and YAML options, see the [README](README.md) and [configuration reference](docs/configuration.md).

## Development setup

Install the project dependencies and Chromium for Playwright:

~~~sh
npm install
npx playwright install chromium
~~~

## Source and generated bundles

Implement card changes in `src/`. `npm run build` uses three independent esbuild builds to generate the tracked, self-contained ESM artifacts `dist/sensor-bar-card-plus.js`, `dist/sensor-bar-card-plus-editor.js` and `dist/sensor-bar-card-plus-seasonal.js`. Install all three in the same directory; register only the core as a Home Assistant JavaScript Module resource. Card and Card Feature runtimes load immediately. Their async `getConfigElement()` factories share one lazy editor companion and return fresh editor instances. The third companion owns optional rendering and is requested only when the core decides it applies. When source or build inputs change, regenerate and include all three files. Do not edit generated bundles by hand.

The build retains ES2018 lowering while preserving native dynamic import and `import.meta`. A deterministic distribution-wide identity hashes source, build script, package metadata, lockfile and esbuild version/options, excluding checkout paths. Companions export that identity without registering elements; the third companion also exports a companion API version and a session factory. The core imports each fixed companion filename relative to its own module URL with a SHA-256 of that companion's final bytes used as the `sbcp_build` cache-busting query key. It does not hash fetched bytes at runtime; integrity relies on the companion's exported deterministic build identity matching the core plus contract, runtime-ownership and editor-tag preflight checks. An explicit failed companion attempt can retry once using `sbcp_retry=1`; further failures require refresh. Editor failure leaves display and optional companion rendering available; third-companion failure leaves display and the Visual Editor available.

~~~sh
npm run build
npm run verify-dist
~~~

`npm run verify-dist` builds into a fresh temporary directory and verifies the exact three production filenames and bytes against tracked dist. Missing, stale or unexpected SBCP production artifacts fail verification. It never rewrites dist or deletes unrelated files. There are no generated chunks, hashed installed filenames, manifest requests or ZIP assets.

For source-mode browser development, run `node tests/visual/server.cjs` and open `http://127.0.0.1:4173/tests/visual/fixtures/harness.html`. The server supplies a current source fingerprint to the common companion loader and both companions, with distinct provenance from production. Refresh after source edits; a changed companion cannot be accepted by an older source runtime. Raw source files served without these development defines cannot load companions. Add `?source=dist` to test the installed production trio. For development in Home Assistant, copy all three built files to the same development directory and register only that directory's core module.

Do not load regular and development SBCP resources together. The first registered runtime wins; unproven or mixed editor ownership fails with a refresh/conflict message. Custom elements cannot be replaced within a page. On manual upgrade, replace both companion files first, then the core, and refresh Home Assistant. Home Assistant Marketplace uses the `sensor-bar-card-plus.js` release asset as its Dashboard resource and installs the companion `sensor-bar-card-plus-editor.js` and `sensor-bar-card-plus-seasonal.js` alongside it; keep all three files in the release assets. The core requests the third companion only when a feature that uses it is active, so ordinary use does not download it. Fixed filenames need no stale-hash cleanup.

## Tests and validation

The package scripts in `package.json` are:

~~~sh
npm run test:unit
npm run test:visual:fast
npm run test:visual:complete
npm run test:visual
npm run verify-dist
npm test
~~~

`npm run test:visual:fast` runs high-value Chromium and WebKit browser journeys for lazy editor loading, companion loading and failure isolation, source/dist Paint editing, Target Paint lifecycle, and keyboard navigation. Use it during everyday development. `npm run test:visual:complete` runs the complete Chromium/WebKit suite with two workers and snapshot updates disabled. Run this once locally before release candidates. `npm test` retains the build, unit, and complete visual sequence.

The visual harness gives every test its normal fresh Playwright context and page. To contain WebKit's long-run process leak, its worker fixture recycles the local WebKit browser after 50 completed contexts when none are active. Tracing remains on Playwright's normal test lifecycle; Chromium and remote `connectOptions` browsers are not recycled. The fixture reads Playwright's internal `_browserOptions` worker fixture so launch settings and trace directories stay consistent. A unit test asserts this fixture is still registered by the pinned Playwright version; review the compatibility assertion when upgrading Playwright.

The companion loading spec deliberately controls the page clock and network routes. It verifies that ordinary Pages request only the core, an explicit activation requests the companion once, a disabled feature does not request it, automatic activation works on a permanently open dashboard, many Cards share one import, pending-load disconnection is safe, and each companion fails independently.

GitHub's **Fast Validation** (`.github/workflows/validate.yml`) runs HACS, verifies committed dist reproducibility and ESM syntax, runs the complete unit suite, and runs the focused Chromium/WebKit browser regression on pushes to `main` and pull requests. Scheduled runs only perform HACS validation and cannot qualify a release. The browser smoke job checks both source and dist where the journey covers both. The exhaustive browser suite remains available as an optional manually dispatched workflow.

The developer's MacBook is the primary environment for complete visual regression testing. Release preparation requires successful Fast Validation for the exact current `main` SHA; the manual Full Validation workflow is optional and is not a release prerequisite.

## Visual regression snapshots

The single canonical Playwright snapshot set is stored under `tests/visual/snapshots/`, without an OS-version suffix. Snapshots cover SBCP-rendered bars, gradients, markers, labels, feature output and responsive composition. Editor controls use state/configuration, keyboard and geometry/containment assertions instead of pixel comparisons, since checkbox and select appearance is controlled by the OS. The visual harness pins locale and accent color.

Run `npm run test:visual:complete` to compare against the canonical snapshots. After an intentional rendering change, generate snapshots locally with `npm run test:visual:update`, inspect every changed image, and commit only reviewed baselines. CI uses updates disabled and never generates or uploads replacement baselines. The comparator keeps its existing 50-pixel, 0.2 threshold for small rasterization differences; it is not raised to absorb layout or appearance changes.

## Release preparation

Before preparing a release candidate, set `package.json` to the intended version. If source or any build input changes, run `npm run build`, include all three regenerated dist files, and confirm them with `npm run verify-dist`. The version, source and matching dist trio must be committed together.

After the change is merged, wait for Fast Validation triggered by the push to the current `main` commit. The release workflow accepts only that successful Fast Validation push run for the exact `main` SHA; a branch dispatch, pull request run, or scheduled HACS-only run does not qualify. Then prepare the release draft:

~~~sh
gh workflow run release-dist.yml --ref main -f version=1.11.1 -f title="Usability and Performance Improvements"
~~~

The Release workflow checks that its commit is still the tip of `main`, requires successful Fast Validation from a `push` event for that exact SHA (scheduled HACS-only and pull request runs do not qualify), checks that the requested version matches `package.json`, refuses an existing tag or release, verifies all three tracked dist files, and records each SHA-256 and size. It then creates the annotated `vX.Y.Z` tag through the GitHub API, creates a DRAFT GitHub Release with the supplied title, and uploads both companions followed by the core. It verifies the exact three-asset set and downloads all three to check bytes, hashes and sizes. The workflow never publishes the release.

After the workflow succeeds, open the draft GitHub Release, paste and review the canonical release notes from the private `private/WHATS-NEW.md`, verify the title, notes, tag, and all three attached JavaScript files, then manually click **Publish release**. Never publish an incomplete draft or a draft from a failed preparation run; repair and verify all matching assets first.

Permanent release-management rules:

- GitHub Release titles must not contain version numbers.
- GitHub Release notes must not contain version numbers anywhere, including headings.
- Release publication is exclusively reserved for Chris. Implementation agents may prepare and verify a draft release only when explicitly assigned; they must never publish it.

## Development and demo fixtures

The Home Assistant YAML fixtures and their shared helpers are under `examples/`:

- `examples/dashboards/sensor-bar-card-plus-playground.yaml` is the interactive feature and QA playground.
- `examples/dashboards/sensor-bar-card-plus-screenshots.yaml` is the screenshot board for curated documentation captures and visual review.
- `examples/dashboards/sensor-bar-card-plus-recipes.yaml` collects the practical recipe cards listed in the [recipe catalogue](examples/recipes/README.md).
- `examples/dashboards/sensor-bar-card-plus-heritage.yaml` compares legacy and structured configuration for compatibility.
- `examples/packages/sensor_bar_card_plus_playground_package.yaml` supplies the template sensors and helpers used by the dashboards.

These fixtures have separate roles. Keep broad interactive exploration, curated captures, practical recipes, and compatibility demonstrations distinct.

## Documentation screenshots

README and documentation images are manually curated assets under `images/`. They may be captured from the screenshot dashboard or Home Assistant when an editor view is needed. These assets are separate from the Playwright snapshots described above. A detailed capture procedure has not been established yet; avoid treating test snapshots as substitutes for documentation images.

## Contribution workflow

1. Make focused changes in `src/` and update or add relevant tests for behavior changes.
2. Run the appropriate test commands and build the distributable when source changes require it.
3. Check the Playground and screenshot board for user-facing layout or rendering changes.
4. Update user documentation when behavior or configuration changes, keeping conceptual guidance in the README and exhaustive field detail in `docs/configuration.md`.
5. Open a pull request with a concise description of the change and its validation.
