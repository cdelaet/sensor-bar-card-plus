# Contributing

Thanks for helping improve Sensor Bar Card Plus. For user-facing behavior and YAML options, see the [README](README.md) and [configuration reference](docs/configuration.md).

## Development setup

Install the project dependencies and Chromium for Playwright:

~~~sh
npm install
npx playwright install chromium
~~~

`npm run test:unit` includes the legacy-config converter spec, which shells out to Python. The spec uses `PYTHON` when set, otherwise a repository-local `.venv` interpreter when present, otherwise `python3`; that interpreter needs `ruamel.yaml==0.19.1`. Without it the unit suite fails. The full browser matrix also needs WebKit and Firefox: `npx playwright install webkit firefox`.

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

## Architectural reuse

Before implementing a change, consult [ARCHITECTURE.md](ARCHITECTURE.md) and verify the relevant ownership and callers in source. Identify the existing responsibilities and entry points the change will use. Record them in the implementation notes or change description, together with the affected hosts, visualization types, configuration scopes, editor destinations and test paths as applicable.

Route each affected path through the established owner for shared product behavior. A host or visualization may supply its own inputs, geometry, layout or lifecycle when those responsibilities belong to that adapter. When existing infrastructure cannot meet the requirement, explain the specific limitation and propose a coherent extension or replacement before implementing it. Name the owner, the contract change and how affected callers will adopt it. **Introducing a parallel implementation of an existing reusable responsibility without prior architectural approval is a blocking acceptance defect.**

Independent reviewers must trace the affected runtime, authoring or test paths from their entry points to their results and verify where each shared responsibility executes. Check affected scopes, fallbacks and lifecycle paths as applicable. Shared imports and helper calls count as reuse only when the owning path still decides the behavior. Reviewers must verify the proposed design and caller adoption when an owner is extended or replaced, and identify any responsibility still duplicated or bypassed.

Changes to accepted reusable infrastructure require corresponding updates to [ARCHITECTURE.md](ARCHITECTURE.md) in the same change. The reference describes accepted implementations only. Keep experimental and rejected implementations out of the reference's reusable baseline.

## Architectural simplicity and requirement escalation

**Permanent engineering principle — SBNS (Simple But Not Stupid).** Prefer the simplest product requirement and architecture that preserves correctness and reliability. Apply this principle to routine engineering decisions and consolidation work.

Prefer consolidation, reuse and extension over new abstractions or corrective coordination. Remove superseded implementations, redundant state, unnecessary wrappers and duplicated responsibilities. Challenge unnecessary complexity even when existing behavior is correct. Before submission, perform an adversarial self-review of plausible user interactions and ownership boundaries, and correct material findings. Assess maintainability, simplicity and architectural cohesion explicitly as acceptance criteria. Explain and justify substantial bundle growth in terms of its cause, benefit and constraints. Do not pursue arbitrary byte-reduction targets or cosmetic refactoring.

Before implementation, exercise engineering judgment against each requirement. If satisfying one would cause substantial code growth or architectural complexity, add state managers/caches/lifecycle mechanisms or a parallel implementation, compromise a cohesive design, require effort disproportionate to user benefit, create significant maintenance costs for exceptional cases, or extensively change previously accepted infrastructure, stop work on that requirement and escalate before coding it.

The escalation must state:

- the requirement and underlying technical difficulty;
- expected complexity, code growth and maintenance implications;
- simpler alternatives, including modifying, restricting or dropping the requirement;
- practical user-facing consequences; and
- the recommended approach and why.

Obtain explicit product-owner approval before proceeding with the affected requirement. Continue independent, unaffected work where practical. Do not silently relax accepted requirements or implement a requirement at any cost. Escalation after implementing a disproportionately complex solution is too late.

## Proportionate correctness and acceptance

**Permanent principle — Proportionate correctness: robustness without disproportionate complexity.** Finding a reproducible imperfection does not by itself justify implementing a correction or blocking acceptance. Do not equate theoretical completeness with engineering quality, or require complex synchronization, defensive infrastructure or additional state solely to eliminate a harmless transient imperfection.

Assess a finding using evidence about realistic occurrence likelihood; actual user-visible consequences; data and configuration integrity; runtime correctness; security, accessibility and reliability; ease of recovery; whether supported ordinary usage is affected; permanent implementation and maintenance cost; and regression risk from the proposed correction. When reproduction requires an artificial sequence, explain whether supported user interactions can realistically produce it.

Distinguish material acceptance blockers from important independently scoped defects, minor imperfections and unlikely edge cases, and speculative scenarios with negligible practical consequences. Report findings accurately and recommend a proportionate disposition. Low severity alone does not establish harmlessness. Maintain strict acceptance standards for data loss, incorrect calculations, security issues, material accessibility problems, ordinary user journeys and meaningful architectural defects.

Independent reviewers must explain why each proposed blocker warrants blocking acceptance. Independent acceptance remains mandatory for substantial changes, but a finding may be accepted as a documented limitation when its consequences and likelihood do not justify further remediation. The product owner retains authority to accept documented limitations and set release priorities. Reconsider an accepted limitation if actual usage demonstrates materially greater likelihood or consequences, or if an independently justified simplification naturally removes it. Apply this judgment to engineering processes and qualification scope as well as production implementation.

## Assignment identity, recovery and authorization

Every assignment prompt and the resulting report must explicitly identify the assignment number, for example `Assignment N:`. If a prompt does not identify its number, ask for it before beginning and include it in the report.

Frequent local recovery commits are the default, including while implementation work is not yet accepted. Commit coherent progress as it is made; acceptance is not a prerequisite for preserving work. Preserve relevant new source, test, and documentation files in those commits. Stage explicit paths, inspect the staged changes, and protect unrelated files and assets from staging, replacement, deletion, or cleanup.

Before handing work to an implementation agent, making substantial corrections, or running experiments, create and verify a recovery checkpoint. Verification means confirming the commit hash and contents include the intended recovery state and that unrelated changes were not included. Record the checkpoint hash and its scope. Label it as a **recovery checkpoint**, distinct from an **independently accepted milestone**; only independent acceptance establishes the latter. Acceptance gates govern progression toward release, not permission to preserve work locally.

Local commits on the current branch are permitted by default. Pushes, merges, branch changes, additional worktrees, and release activities require explicit authorization for the current assignment. Release activities include dispatching workflows, creating or moving tags, preparing or publishing releases; publication remains exclusively reserved for Chris.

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

`npm run test:visual:fast` runs high-value Chromium and WebKit browser journeys for lazy editor loading, companion loading and failure isolation, source/dist Paint editing, Target Paint lifecycle, and keyboard navigation. Use it during everyday development. `npm run test:visual:complete` runs the complete local matrix — Chromium, WebKit and the configured Firefox projects — with two workers and snapshot updates disabled; run it once locally before release candidates. `npm test` runs the build, the unit suite and `test:visual` (`playwright test`) using Playwright's default worker count; it is not identical to the explicit two-worker `test:visual:complete` command.

The visual harness gives every test its normal fresh Playwright context and page. To contain WebKit's long-run process leak, its worker fixture recycles the local WebKit browser after 50 completed contexts when none are active. Tracing remains on Playwright's normal test lifecycle; Chromium and remote `connectOptions` browsers are not recycled. The fixture reads Playwright's internal `_browserOptions` worker fixture so launch settings and trace directories stay consistent. A unit test asserts this fixture is still registered by the pinned Playwright version; review the compatibility assertion when upgrading Playwright.

The companion loading spec deliberately controls the page clock and network routes. It verifies that ordinary Pages request only the core, an explicit activation requests the companion once, a disabled feature does not request it, automatic activation works on a permanently open dashboard, many Cards share one import, pending-load disconnection is safe, and each companion fails independently.

### Targeted browser project selection

Targeted Playwright runs must name the intended projects explicitly and select only projects whose `testMatch` includes the target spec. The default project is named `''` and uses Chromium. WebKit and Firefox are split into repository-specific projects; consult [`playwright.config.cjs`](playwright.config.cjs) when selecting a spec.

| Project | Browser and matching scope |
|---|---|
| `''` | Chromium default project |
| `webkit-editor-acceptance` | `acceptance/editor-acceptance`, `editor-palette-escape-focus`, `editor-gradient-enter-focus` |
| `webkit-reference-identity` | `editor-reference-marker-identity` |
| `webkit-bar-identity` | `bar-identity` |
| `webkit-stack-actual` | `stack-actual` |
| `webkit-editor-disclosure-scroll` | `editor-disclosure-scroll`, `editor-numeric-drafts`, `editor-inherited-sync`, `external-editor-sync`, `editor-color-controls`, `paint-editor-ux`, `editor-paint-preset-library`, `editor-bars-infrastructure` |
| `webkit-lazy-editors` | `lazy-editor-loading` |
| `webkit-seasonal-companions` | `seasonal-companion-loading` |
| `webkit-history-loading-messages` | `history-loading-messages`, `universal-message-icon-alignment` |
| `webkit-editor-performance` / `firefox-editor-performance` | `editor-performance-lifecycle` |
| `webkit-contextual-disclosures` / `firefox-contextual-disclosures` | `editor-contextual-disclosures` |
| `webkit-paint-destinations` | Paint destination contract/isolation, default-segment, scale-preview, palette-activity, preset-runtime and Target Paint specs listed in `playwright.config.cjs` |
| `webkit-security-acceptance` | `acceptance/security-hardening` |
| `webkit-visual` | The broad WebKit visual spec group listed in `playwright.config.cjs`, including `needle-checkbox` |

Repository-specific examples:

~~~sh
npm run test:visual -- editor-bars-infrastructure.spec.js --project='' --project=webkit-editor-disclosure-scroll --workers=2
npm run test:visual -- editor-performance-lifecycle.spec.js --project='' --project=webkit-editor-performance --workers=2
npm run test:acceptance:chromium
npm run test:acceptance:webkit
~~~

`npm run test:acceptance:webkit` selects both the editor and security acceptance projects. Do not assume that a targeted spec runs in WebKit or Firefox unless its matching project is selected. Keep the chosen browser set proportionate to the changed path and the existing validation tier.

## Validation execution supervision

Agents are responsible for supervising the validation they start, not only launching commands. Monitor the process and output until completion, compare elapsed time with the applicable baseline and [execution-time budget](#execution-time-budgets), and investigate abnormal duration promptly. Preserve successful results as reusable evidence and avoid rerunning them without a coverage reason.

When a run fails, determine whether the evidence points to a product defect or an environmental failure. Fail fast on repeated environmental failures, especially browser launch failures; do not retry a known failing browser launch. Safely terminate only the affected process when it is hung or continuing it cannot produce useful evidence. Record the failure, classification, and any useful output, then follow the existing validation tiers and budgets. Do not reduce a mandatory gate to compensate for an environmental failure.

GitHub's **Fast Validation** (`.github/workflows/validate.yml`) runs HACS, verifies committed dist reproducibility and ESM syntax, runs the complete unit suite, and runs the focused Chromium/WebKit browser regression on pushes to `main` and pull requests. Firefox projects are not part of Fast Validation. Scheduled runs only perform HACS validation and cannot qualify a release. The browser smoke job checks both source and dist where the journey covers both. The exhaustive browser suite remains available as an optional manually dispatched workflow. It installs Chromium, WebKit and Firefox and runs all configured Playwright projects with one worker and snapshot updates disabled.

The developer's MacBook is the primary environment for complete visual regression testing. Release preparation requires successful Fast Validation for the exact current `main` SHA; the manual Full Validation workflow is optional and is not a release prerequisite.

## Defect correction and test evidence

First assess defects under [proportionate correctness and acceptance](#proportionate-correctness-and-acceptance). For a finding selected for correction, use the following evidence sequence. A test that passes after the fix is **not**, by itself, evidence that the defect is closed.

1. **Reproduce the defect** against the current implementation and record the failing behaviour: command, build mode (source or dist), configuration, entity values and browser.
2. **Find the existing coverage** that can express the defect. Strengthen or extend that test before adding a new case or file. A new test needs a reason the existing coverage cannot carry the assertion.
3. **Run the strengthened test against the uncorrected implementation** and confirm it fails for the intended reason — not because of an unrelated error, timeout or missing fixture.
4. **Correct the implementation.**
5. **Run the same test against the corrected implementation** and confirm it passes on the intended assertion.
6. **Record the before-and-after evidence** in the change description or the private qualification record: command, test name, observed failure and observed pass.
7. **The independent reviewer verifies** that the test exercises the defective code path and asserts contract-level or user-visible behaviour. A test that passes because it exercises an adjacent path, or that could still pass with the defect present, does not close a finding.

If a defect cannot be reproduced deterministically (timing, environment, third-party behaviour), document the limitation and the alternative evidence used — probes, logs, instrumentation, recordings — and state explicitly what remains unproven. Do not silently waive the requirement.

## Test-suite efficiency

Regression coverage is mandatory; a new test case is not necessarily mandatory.

- Extend existing tests before adding new ones.
- Prefer the lowest appropriate testing level: unit tests before browser tests, browser tests before visual snapshots.
- Use browser tests for behaviour that genuinely depends on browser execution — layout, focus, gestures, DOM identity, companion loading, Paint composition.
- Use visual snapshots only for genuinely visual requirements.
- Avoid redundant or substantially overlapping cases.
- Avoid unnecessary multiplication across browsers, themes, directions, configuration variants and source/dist modes. Choose the smallest matrix that can catch the defect, and state why any additional dimension is required.
- Consolidate overlapping tests where meaningful assertions and coverage can be preserved.
- Reuse expensive fixtures and setup where test isolation permits.
- Keep execution deterministic and tests independent.

Never weaken existing coverage or a mandatory validation gate to shorten a run. A slow test that uniquely covers a release gate stays.

## Proportionate validation

Validation must be proportionate to the nature, scope and risk of the change.

- Documentation-only changes do not require production regression testing unless they affect executable configuration, build processes or validation infrastructure.
- Reuse existing validation evidence when the relevant implementation and test conditions remain unchanged.
- Collect non-critical baseline measurements during the next scheduled applicable validation run rather than starting an additional run only to record them for a documentation change.
- Independent reviewers apply the same principles: they may accept reused evidence and deferred measurements when the conditions are stated, and must not demand a run that adds no coverage.
- No mandatory validation gate may be skipped under the pretext of efficiency.

Implementation and review assignments must distinguish:

| Category | Meaning |
|---|---|
| **Mandatory validation** | Required by an applicable gate — Fast Validation, the release tier, or the tier the change actually touches. |
| **Reusable evidence** | Existing results whose implementation, toolchain and test conditions are unchanged. Name the run and commit they came from. |
| **Deferred measurement** | A non-critical baseline recorded at the next scheduled applicable run, with the deferral and its reason stated. |

A deferred measurement is never a deferred test. Deferral applies to optional baseline numbers, not to a gate a change is required to pass.

## Execution-time budgets

Initial planning targets. They are engineering targets, not permission to skip mandatory validation.

| Validation level | Target |
|---|---:|
| Focused development validation | under 5 minutes |
| Full unit suite | under 2 minutes |
| Feature branch qualification | under 15 minutes |
| Complete release qualification | under 45 minutes |
| Complete qualification investigation threshold | 60 minutes |

These are planning targets, not hard acceptance gates. Exceeding a target requires an explanation in the change description or checkpoint record. Exceeding the 60-minute complete-qualification investigation threshold requires an efficiency investigation and explicit approval before accepting further growth. Never skip tests or weaken coverage to satisfy a budget.

**What the tiers cover.**

- *Focused development validation* is the focused browser tier (`npm run test:visual:fast`) and/or the affected spec or unit filter.
- *Feature branch qualification* is the mandatory tier for the change: the full unit suite, the focused Chromium/WebKit source/dist journeys affected by the change, and distribution verification when source or build inputs changed.
- *Complete release qualification* covers the automated release-candidate set: `npm run build`, `npm run verify-dist`, the three ESM syntax checks, the full unit suite, and the complete Playwright matrix (Chromium, WebKit and Firefox, including the acceptance specs). Manual Home Assistant journeys and release-draft preparation are outside the timed budget.

A measured baseline for one tier is not a baseline for another. The recorded 22 min 29 s for the complete tier is the **browser-suite component only**; the automated set as a whole has not been measured as one composite. Build, unit and verification add roughly two minutes from the separately recorded component timings (the unit timing is reported, not independently verified), but no composite measurement exists. **Compliance with the 60-minute threshold is not assessed** until the complete qualification sequence is timed; a browser-suite measurement alone cannot establish it.

Establish actual baselines on the documented hardware, browser and worker configuration before assessing compliance, or defer a non-critical baseline to the next scheduled applicable run under [proportionate validation](#proportionate-validation); the measured baselines for the pinned toolchain are kept with the private release records. Record test counts and durations at integration checkpoints and investigate material growth rather than accepting progressively longer execution times. Re-measure when the hardware, browser set, worker configuration or suite composition changes materially.

The complete browser matrix is a release activity, not a per-commit gate. Use focused selections during development (`npm run test:visual:fast` and the affected spec or unit filter), feature-branch qualification before integration, and the complete matrix once per release candidate.

## Visual regression snapshots

The single canonical Playwright snapshot set is stored under `tests/visual/snapshots/`, without an OS-version suffix. Snapshots cover SBCP-rendered bars, gradients, markers, labels, feature output and responsive composition. Editor controls use state/configuration, keyboard and geometry/containment assertions instead of pixel comparisons, since checkbox and select appearance is controlled by the OS. The visual harness pins locale and accent color.

Run `npm run test:visual:complete` to compare against the canonical snapshots. After an intentional rendering change, generate snapshots locally with `npm run test:visual:update`, inspect every changed image, and commit only reviewed baselines. CI uses updates disabled and never generates or uploads replacement baselines. The comparator keeps its existing 50-pixel, 0.2 threshold for small rasterization differences; it is not raised to absorb layout or appearance changes.

## Review expectations

Reviewers assess [architectural reuse](#architectural-reuse), correctness, test effectiveness **and** test efficiency. Challenge, in particular:

- tests that do not reproduce the claimed defect;
- assertions that can pass despite incorrect behaviour;
- redundant or substantially overlapping coverage;
- unnecessary browser, theme, direction, configuration or source/dist matrix expansion;
- excessively expensive fixtures;
- unjustified increases in suite execution time;
- consolidation proposals that inadvertently reduce coverage.

A defect fix is not approved without before-and-after evidence, or without a documented reproduction limitation and the alternative evidence that replaces it.

## Release preparation

Release preparation and every related external action require explicit authorization under [Assignment identity, recovery and authorization](#assignment-identity-recovery-and-authorization). The commands below document the workflow; do not dispatch or publish it without that authorization.

Before preparing a release candidate, set `package.json` to the intended version. If source or any build input changes, run `npm run build`, include all three regenerated dist files, and confirm them with `npm run verify-dist`. The version, source and matching dist trio must be committed together.

### Protected-branch release integration

Every release enters `main` through a GitHub pull request. Never push directly to `main`, force-push, change protection rules or use a bypass, including an administrator override.

1. **Check the live repository.** Inspect the rulesets and branch protection that apply to `main`, required checks and reviews, update requirements and allowed merge methods. Record the actual remote `main` and release branch tips, the approved release commit and its Git tree (`git rev-parse HEAD^{tree}` on the approved checkout). Preserve the qualification evidence and account for every change since qualification.
2. **Open the PR with Chris’s explicit approval.** Obtain authorization for both the release branch push and the PR against `main`. Push only the approved release branch without tags. Match the remote head to the approved commit and confirm the PR head and base. Include the validation summary and keep private evidence out of the PR.
3. **Meet the PR requirements.** Wait for all required PR checks and reviews, including any required approvals or conversation resolution. Keep the branch up to date if required. Recheck the live base, approved head, proposed merge tree and GitHub mergeability immediately before merging. If the head or base changes, reassess the delta, approvals and checks. Obtain renewed approval for any changed release content.
4. **Merge through GitHub.** Use only a method permitted by both the repository and the active rules, with Chris’s explicit merge authorization. Pin the expected PR head SHA when merging. Record the PR URL, checks, review decision, merge method and resulting commit.
5. **Verify the integrated tree.** Fetch the live `main` tip and confirm it is the reported merge result. Compare its entire Git tree with the approved release tree. The commit SHA can change during integration. The tree must match exactly. Preserve any divergent local work and reconcile local `main` only by a safe, authorized fast-forward.
6. **Verify the release gate.** Require a successful **Fast Validation** run (`.github/workflows/validate.yml`) with event `push`, branch `main` and the exact current remote `main` SHA. Verify **HACS**, **Dist and unit tests** and **Browser smoke (Chromium and WebKit)** all succeeded. Record the run URL and SHA, then recheck the live tip. PR checks, manual runs, scheduled runs and runs for another SHA cannot satisfy this gate.

Stop and preserve evidence if a required check fails, the tree differs, the tip moves during verification or a repository rule blocks integration. Resolve the discrepancy with Chris before proceeding.

### Draft preparation

Dispatch the Release workflow only after the [protected-branch procedure](#protected-branch-release-integration) succeeds and Chris separately authorizes draft preparation. Replace the example inputs below with the approved version and version-free title.

~~~sh
gh workflow run release-dist.yml --ref main -f version=1.11.1 -f title="Usability and Performance Improvements"
~~~

The Release workflow checks that its commit is still the tip of `main`, requires successful Fast Validation from a `push` event for that exact SHA (scheduled HACS-only and pull request runs do not qualify), checks that the requested version matches `package.json`, refuses an existing tag or release, verifies all three tracked dist files, and records each SHA-256 and size. It then creates the annotated `vX.Y.Z` tag through the GitHub API, creates a DRAFT GitHub Release with the supplied title, and uploads both companions followed by the core. It verifies the exact three-asset set and downloads all three to check bytes, hashes and sizes. The workflow never publishes the release.

After the workflow succeeds, open the draft GitHub Release, paste and review the canonical release notes from `private/WHATS-NEW.md` and verify the title, notes, tag and all three attached JavaScript files. Leave the verified draft for Chris. Only Chris may click **Publish release**. An incomplete draft or failed preparation run blocks publication.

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

1. Identify the reusable infrastructure before making focused changes. Follow [architectural reuse](#architectural-reuse), [defect correction and test evidence](#defect-correction-and-test-evidence) and [test-suite efficiency](#test-suite-efficiency). Extend existing coverage first, reproduce a defect before correcting it, and keep the validation tier proportionate to the change.
2. Run the appropriate test commands and build the distributable when source changes require it.
3. Check the Playground and screenshot board for user-facing layout or rendering changes.
4. Update user documentation when behavior or configuration changes, keeping conceptual guidance in the README and exhaustive field detail in `docs/configuration.md`.
5. Prepare a concise change report with the infrastructure reused or extended and the applicable validation evidence. Open or submit a pull request only when explicitly authorized. Include before-and-after evidence or the documented reproduction limitation for defect fixes.
