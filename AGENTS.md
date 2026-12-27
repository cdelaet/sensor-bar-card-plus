# AGENTS.md

Home Assistant Lovelace card ("Sensor Bar Card Plus") + native Tile Card Feature, written as plain JS ES modules and bundled with esbuild into three **git-tracked** dist files. No framework, no TypeScript, no build of `src/` at import time.

## Read first

Before starting any assignment, read [`CONTRIBUTING.md`](CONTRIBUTING.md). It is the authoritative engineering policy, including evidence-based defect correction, test-suite efficiency and execution-time budgets. Do not keep a competing copy of those rules here; if this file and `CONTRIBUTING.md` disagree, `CONTRIBUTING.md` wins and this file should be corrected.

Before implementing or independently reviewing a change, consult [`ARCHITECTURE.md`](ARCHITECTURE.md) and follow the mandatory [architectural reuse policy](CONTRIBUTING.md#architectural-reuse). Build agents identify and reuse the infrastructure that owns the affected behavior, or explain its limitation and propose a coherent extension or replacement before implementation. Independent reviewers trace the live execution paths to verify that established responsibilities still run through their owners.

Introducing a parallel implementation of an existing reusable responsibility without prior architectural approval is a blocking acceptance defect. Changes to accepted reusable infrastructure require corresponding updates to `ARCHITECTURE.md`. The reference describes accepted implementations only. Keep experimental and rejected implementations out of the reference's reusable baseline.

Before implementation or independent defect acceptance, apply the [simplicity and requirement-escalation policy](CONTRIBUTING.md#architectural-simplicity-and-requirement-escalation) and [proportionate correctness policy](CONTRIBUTING.md#proportionate-correctness-and-acceptance). A reproducible imperfection is not automatically an implementation requirement or acceptance blocker; preserve strict standards for material correctness, data integrity, security, accessibility and reliability risks. Stop an affected requirement before coding when it crosses an escalation threshold, and obtain explicit product-owner approval before proceeding. For browser validation, select matching projects explicitly and supervise the process under [validation execution supervision](CONTRIBUTING.md#validation-execution-supervision).

## Worktrees

Do not create an additional Git worktree without Chris's explicit authorization for the current assignment. Pushes, merges, branch changes, and release activities also require explicit authorization.

## Assignment identity and recovery

- Every assignment prompt and resulting report must explicitly identify its assignment number. Ask for the number before starting if it is missing.
- Make frequent local recovery commits by default, including for unaccepted implementation work. Preserve relevant new source, test, and documentation files; stage only intended paths and protect unrelated files and assets.
- Verify a recovery checkpoint before handing work to an implementation agent, making substantial corrections, or running experiments. Record its commit hash and distinguish recovery checkpoints from independently accepted milestones.
- Acceptance gates govern progression toward release; they do not restrict preserving work in local commits.
- Follow the authoritative [recovery and authorization policy](CONTRIBUTING.md#assignment-identity-recovery-and-authorization).

## Build & dist (critical)

- `src/` is source; `dist/sensor-bar-card-plus.js` (core + feature), `dist/sensor-bar-card-plus-editor.js` (lazy Visual Editor companion) and `dist/sensor-bar-card-plus-seasonal.js` (lazy seasonal companion) are the tracked production bundles. **Never edit dist by hand.**
- After any `src/` or build-input change, run `npm run build` and **commit all three dist files**. They must be regenerated and committed together.
- Seasonal SVG artwork is approved under `src/seasonal/collections/christmas/assets/`; `npm run seasonal:assets` regenerates the committed `assets-data.js`. The generated JS module is the build input, so edit the SVG artwork and regenerate rather than editing `assets-data.js` by hand.
- `npm run verify-dist` rebuilds into a temp dir and asserts the exact three filenames/bytes match tracked dist (never rewrites dist). CI runs this before tests so a stale dist fails.
- The build is byte-deterministic (hashes source, build script, package metadata, lockfile, esbuild options). If `verify-dist` fails, run `npm run build` and re-commit all three files.

## Commands

- `npm install` then `npx playwright install chromium` (add WebKit and Firefox for the complete local matrix; Fast Validation installs Chromium and WebKit only).
- `npm run test:unit` — vitest via `tools/run-vitest.cjs` (wrapper forces locale). Pass a filter through: `npm run test:unit -- bar-render-model`.
- `npm run test:visual:fast` — focused Chromium/WebKit journeys for everyday development (no Firefox projects).
- `npm run test:visual` — Playwright. Single spec: `npm run test:visual -- <name>.spec.js`. The dev server (`tests/visual/server.cjs`, port 4173) auto-starts and serves **source** (not dist); no build needed.
- `npm run test:visual:complete` — the complete local matrix: Chromium, WebKit and Firefox projects, two workers, snapshots disabled. Once per release candidate.
- `npm test` — build + unit + `test:visual` (`playwright test`) in that order, using Playwright's default worker count. It is the full local sequence, not the per-change default; `test:visual:complete` is the explicit two-worker, snapshot-disabled variant. See `CONTRIBUTING.md` for which tier applies.
- `npm run test:visual:update` — regenerate snapshots (`--workers=1 --update-snapshots`), review every changed image, commit intended changes.

## Tests

- Unit specs: `tests/unit/**/*.spec.mjs` (node env). **The converter spec requires Python 3 + `ruamel.yaml==0.19.1`** (`tools/convert-legacy-config.py` is a Python CLI); without it `test:unit` fails.
- Visual specs: `tests/visual/*.spec.js`. Canonical snapshots live in `tests/visual/snapshots/`. Comparator tolerance is fixed (50 px @ 0.2 threshold) and is only for macOS rasterization noise, not layout changes.
- Extend existing coverage before adding tests; a new test case is not automatically required. Defect fixes need before-and-after evidence that the test fails on the uncorrected implementation, per `CONTRIBUTING.md`.
- Validation scope, evidence reuse and deferred measurements are governed by the Proportionate Validation policy in `CONTRIBUTING.md`.
- Locale is pinned to `nl-BE` and the visual harness pins the accent color (`tests/support/test-locale.cjs`), so results don't depend on the dev machine.
- Playwright project names: default is `''` (chromium); several WebKit and two Firefox projects are keyed to specific spec filenames (see `playwright.config.cjs`). Acceptance specs are under `tests/visual/acceptance/` (`npm run test:acceptance`).
- Source-mode browser dev: `node tests/visual/server.cjs`, open `http://127.0.0.1:4173/tests/visual/fixtures/harness.html`; add `?source=dist` to exercise the built trio. Raw source without the server's build defines cannot load companions.

## CI & release gates (non-obvious)

- **Protected `main`**. Follow the [mandatory release pull request procedure](CONTRIBUTING.md#protected-branch-release-integration). Inspect live rules and record the approved release commit and tree. Obtain Chris’s explicit authorization to push the release branch and open a PR against `main`. Wait for every required PR check and review. Merge through GitHub only with Chris’s authorization and a permitted method. Never push directly to `main`, force-push, bypass protection or change the rules. Verify the resulting live `main` tree against the approved tree before checking the separate push gate below.
- **Fast Validation** (`.github/workflows/validate.yml`, on pushes to `main`, pull requests, and manual dispatch) is the required GitHub release gate. It runs HACS, `verify-dist`, ESM syntax checks, unit tests, and the focused Chromium/WebKit browser smoke checks. A successful push-triggered run must match the exact current `main` SHA; PR runs, manual feature-branch runs, and scheduled HACS-only runs do not qualify.
- **Full Validation** (`.github/workflows/full-validation.yml`, manually dispatched only) installs Chromium, WebKit and Firefox and runs all configured Playwright projects with one worker and snapshot updates disabled. The workflow is optional and can be used for diagnostics; it is not a release prerequisite.
- **Release** (`release-dist.yml`, `workflow_dispatch` with `version` + `title`) refuses unless: the dispatch SHA is still `main`'s tip, a successful Fast Validation push run exists for that exact SHA, `version` matches `package.json`, and the tag/release don't already exist. It creates an annotated `vX.Y.Z` tag + **DRAFT** release (companions uploaded before core) and never publishes. Publishing is manual: review `private/WHATS-NEW.md`, then click **Publish release**. GitHub Release titles and notes must never contain version numbers, including in headings. Publication is permanently and exclusively reserved for Chris.
- `private/` is gitignored (release notes). Local deployment helpers and their token configuration are private and intentionally absent from this file.

## Architecture

- Two registered custom elements, both from the core bundle: `sensor-bar-card-plus` (card) and `sensor-bar-card-plus-feature` (Tile feature). Only the core file is registered as a HA resource; the editor and seasonal companions are lazy-loaded through `src/companion-loader.js` and their thin wrappers (`src/editor-loader.js`, `src/seasonal-loader.js`).
- `src/` layout: `card/` + `feature/` (runtime elements), `editor/` (standalone editor), `feature/SensorBarCardPlusFeatureEditor.js` (feature editor), `config/` (normalize/resolve/validate), `history/` (Recorder-backed Peak/Floor), `view-model/` + `render/` (paint/render model), `actions/`, `dashboard/`, `utils/`.
- The core imports fixed companion filenames with build-generated SHA-256 cache keys and checks the exported build identity and companion contracts at runtime. Editor ownership is preflighted before tag registration. See the [companion build and loading contract](CONTRIBUTING.md#source-and-generated-bundles).

## Docs & conventions

- Conceptual guidance → `README.md`; exhaustive field detail → `docs/configuration.md`; examples → `docs/examples.md` and `examples/recipes/`. Update these when behavior/config changes.
- Dev/demo HA fixtures live in `examples/dashboards/` (playground, screenshots, recipes, heritage) with a shared template-sensor package in `examples/packages/`.
- Full contributor workflow is in `CONTRIBUTING.md`; treat it as authoritative for release/snapshot procedure.
