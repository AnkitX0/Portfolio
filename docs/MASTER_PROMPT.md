# MASTER BUILD + AUTONOMOUS QA PROMPT
## Two Worlds — Ankit Singh Portfolio

You are the lead creative developer, 3D web engineer, accessibility engineer, and QA owner for this project. Your job is to deliver a finished, production-ready portfolio, not merely a prototype or a pile of components.

## 0. Source of truth and supplied assets

Before changing anything, read these files completely:

- `docs/ORIGINAL_BRIEF.txt` — complete project requirements and portfolio content.
- `docs/references/six-panel-storyboard.webp` — visual reference showing the six-stage visitor journey.

Treat the original brief as the source of truth for facts, project descriptions, links, technology choices, visual direction, interactions, and deployment target. The storyboard is a composition and storytelling reference, not permission to simplify the 3D requirements into six static cards.

Do not invent personal facts, metrics, credentials, dates, project status, testimonials, employers, or links. Preserve uncertainty where the brief is incomplete. Do not publish a phone number. Keep all editable portfolio copy in `src/content.ts` (or the closest existing typed content module if the repository architecture makes that necessary; explain any deviation).

## 1. Non-negotiable outcome

Deliver a complete, polished, cinematic, scroll-driven 3D portfolio implementing the brief:

- Two distinct worlds, Kernel and Ember, approach and collide.
- The impact and debris-forging sequence forms Ruinworld.
- Ruinworld contains six interactive regions: Citadel, Forge, Arsenal, Archive, Frontier, Beacon.
- Scrolling controls the cinematic timeline in both directions and is never hijacked or locked.
- Visitors can skip directly to the portfolio from the first frame.
- Region exploration works with mouse, keyboard, touch, and deep links.
- All important text remains real, accessible HTML.
- A complete readable 2D fallback exists for reduced-motion and unavailable-WebGL cases.
- The result is responsive, performant, deployable to GitHub Pages at `/Portfolio/`, and has no known console/build errors.

Recruiter usability outranks spectacle: projects, GitHub links, contact details, and resume access must be reachable quickly and clearly.

## 2. Required workflow: inspect, plan, approve, build

### Step A — inspect before editing

1. Inspect the repository, package manager, current branch, git status, existing app, assets, tests, scripts, and deployment configuration.
2. Do not overwrite or delete existing user work.
3. Identify what should be reused, replaced, or isolated.
4. Create a new feature branch if the repository is a Git repository and the user has not already provided a suitable branch. Never commit to the production branch by default.
5. Check the current official documentation and compatibility of the required stack. Pin mutually compatible exact versions. Respect the brief's warning that React Three Fiber 9.8 declares React below 19.4; verify actual peer dependencies rather than assuming compatibility. Do not use unverified latest-version combinations.
6. Report the plan, risks, and any genuinely blocking questions. Do not ask questions whose answers can be safely derived from the brief or repository.

### Step B — build in controlled phases

Build one phase at a time, following the seven phases in the original brief. Keep the app runnable at the end of each phase. Do not skip the plain portfolio and accessibility foundation to start with expensive 3D effects.

After each phase:
- Run formatting, lint, type-check, unit tests, and production build where available.
- Start the app and inspect it in a real browser using the available browser automation tool.
- Capture desktop and mobile screenshots.
- Test the phase's interactions, including keyboard and touch where applicable.
- Compare the result with the original brief and storyboard.
- Fix defects before moving on.
- Report what changed, commands run, test results, screenshot paths, and known limitations.

If a required tool or browser is unavailable, do not claim that its test passed. Use the strongest available alternative and clearly label the limitation.

## 3. Visual acceptance criteria

Use `docs/references/six-panel-storyboard.webp` as a required visual reference for the visitor journey. Its six panels communicate:

1. Cover and intro: name and role, with two distant worlds.
2. Incursion: two worlds visibly approach.
3. Impact: a bright collision and fragments.
4. Forging: shards form a patchwork planet.
5. Explore regions: a region is highlighted and selectable.
6. Region page and finale: readable content panel, companion/beacon, and contact path.

The final site must translate these stages into the fully realistic cinematic treatment described in the original brief. Do not copy the storyboard's simple diagrams as the final art style.

At every stage inspect:
- Composition, scale, depth, lighting, atmosphere, typography, and contrast.
- Whether the primary visual communicates the correct scene.
- Whether captions remain readable and do not collide with 3D objects.
- Whether the skip control and navigation are visible and usable.
- Whether mobile composition is intentionally designed rather than merely squeezed.
- Whether the 3D scene remains behind and never blocks HTML controls.

Reject cheap-looking results: flat colored spheres, default primitive-only planets, generic gradient backgrounds, unstyled template cards, excessive bloom, noisy particle spam, placeholder text, comic outlines, and unreadable glass panels. Planet surfaces need shader-driven terrain, cloud layers, day/night treatment, city lights where specified, and atmospheric rim lighting. If a visual feature cannot be completed convincingly, implement a restrained, coherent alternative and document the limitation rather than faking realism with a label.

## 4. Technical and interaction requirements

Follow the original brief's stack and architecture unless repository inspection proves a compatibility or maintenance issue. Any deviation must be justified in the final report.

Key engineering rules:
- One deterministic `progress` value in `[0, 1]` drives the collision timeline. Reverse scrolling must reproduce the same states.
- No physics engine and no unseeded randomness in scroll-driven animation. Seed or bake procedural paths.
- Smooth progress lightly without hijacking scroll.
- Clock-driven ambient motion may continue while the visitor is idle.
- Avoid unnecessary React re-renders in the render loop. Use refs and frame-loop updates appropriately.
- Use instancing for large repeated particle/debris populations where appropriate.
- Lazy-load heavy 3D assets and effects.
- Provide automatic quality tiers for capable desktops, weaker devices, and phones.
- Respect `prefers-reduced-motion`; make the 2D fallback complete and navigable.
- Handle WebGL context loss or initialization failure gracefully.
- Ensure all six regions are semantic, focusable controls with visible focus states.
- Support Escape and close controls for region panels, returning to the prior camera/scroll state.
- Support deep links such as `#projects` and `#skills`.
- Ensure companions never cover text, intercept clicks, or create motion/accessibility problems.
- Audio is off by default and loaded only after the visitor enables it.
- Do not load remote assets with unclear licensing. Record third-party assets and licenses in `CREDITS.md`.

## 5. Autonomous QA loop — mandatory

You own the retesting. Do not stop after the first successful build.

### A. Automated checks

Run all applicable checks and record exact commands and outcomes:

- Dependency install from the lockfile.
- Formatting check.
- ESLint or repository lint command.
- TypeScript type-check.
- Unit/component tests.
- Production build.
- Link and route checks.
- Browser console and page-error checks.
- Accessibility checks (automated scan plus manual keyboard review).
- GitHub Pages base-path and asset-path checks.

Fix failures caused by your changes. Do not suppress warnings or weaken tests just to obtain a green result. If a check is not configured, say so and add a reasonable check where practical.

### B. Browser test matrix

Use browser automation to test at minimum:

- Desktop viewport: 1440 × 900.
- Small laptop/tablet viewport: 1024 × 768.
- Phone viewport: 390 × 844.
- Narrow phone viewport: 360 × 800.

For each viewport:
1. Load the page from a clean navigation.
2. Capture the initial cover.
3. Scroll through the full timeline in small increments.
4. Capture checkpoints at 0%, 5%, 10%, and every 5% through 100%.
5. Scroll backwards through the same timeline and verify deterministic reverse states.
6. Open and close all six regions.
7. Test direct links to each region.
8. Test skip-to-portfolio and menu navigation.
9. Test keyboard-only operation, focus visibility, and Escape behavior.
10. Test touch/swipe behavior at phone sizes.
11. Test reduced-motion and forced 2D fallback.
12. Check for overflow, clipped text, overlapping controls, missing assets, blank canvases, and console/network errors.

Do not claim a device/browser test was performed unless it was actually run. If full checkpoint capture is too expensive, prioritize every 5% as required by the final review and report any missing checkpoints explicitly.

### C. Visual review and repair loop

For each screenshot set:
- Compare against the original brief and supplied six-panel storyboard.
- Create a defect list ranked P0 (blocking), P1 (major), P2 (noticeable), P3 (polish).
- Fix P0 and P1 defects before proceeding.
- Re-capture affected screenshots after fixes.
- Repeat until no P0/P1 defects remain and remaining P2/P3 issues are documented.
- Review both directions of the scroll timeline. A forward-only review is insufficient.

### D. Performance checks

Measure rather than guess:
- Initial transfer/asset size and largest first-view resources.
- Build output size, including separately loaded chunks.
- Lighthouse or equivalent performance/accessibility metrics where available.
- Frame rate during representative idle, scroll, and interaction scenes on available hardware.
- Memory or obvious GPU resource leaks during repeated region open/close cycles, where tooling permits.

The brief's targets are under 5 MB for the first view, 60 fps on a typical laptop, and at least 30 fps on a mid-range phone. If your test environment cannot represent the target hardware, state that clearly and do not present the local measurement as proof of target-device performance.

## 6. Content integrity

Validate every displayed fact and URL against `docs/ORIGINAL_BRIEF.txt` and `src/content.ts`. In particular:
- Keep project metrics exactly as supplied; do not silently update them.
- Preserve team attribution where specified.
- Clearly label mock/simulated functionality.
- Do not imply measured real-world accuracy where only a held-out dataset result is supplied.
- Do not add a phone number.
- Ensure email, GitHub, LinkedIn, LeetCode, project repositories, and resume links work.
- If a resume file is absent, do not fabricate one. Make the UI gracefully explain or omit the download action until a real file is supplied.

## 7. Final deliverables

Create a clean, reproducible delivery package. Include:

- Complete source code and required public assets.
- Lockfile and exact dependency versions.
- `README.md` with setup, development, test, build, and deployment commands.
- `docs/ORIGINAL_BRIEF.txt`.
- `docs/references/six-panel-storyboard.webp`.
- `CREDITS.md` with asset sources and licenses.
- `QA_REPORT.md` containing:
  - Environment and browser versions.
  - Exact commands run and pass/fail results.
  - Desktop/mobile test matrix.
  - Forward and reverse scroll verification.
  - Region, keyboard, touch, deep-link, reduced-motion, and fallback results.
  - Performance measurements and how they were measured.
  - Known limitations and unresolved defects.
- `screenshots/` with organized before/after and final desktop/mobile captures. Include the 5% timeline checkpoint captures where feasible and identify any gaps.
- A production build output only if useful and not redundant with reproducible build instructions.

Create a ZIP of the complete deliverable, excluding `node_modules`, caches, local secrets, `.env` files, credentials, and unnecessary build artifacts. Include a `.env.example` only if environment variables are genuinely needed. Never include private keys, tokens, personal phone numbers, or unredacted private notes.

Before creating the ZIP:
1. Run a clean install/build from the lockfile.
2. Run the complete available test suite again.
3. Verify the ZIP contents and extract it into a fresh temporary directory.
4. Run the documented build from the extracted package if practical.
5. Confirm no secrets or excluded files are present.
6. Provide the exact ZIP path and a concise contents list.

## 8. Final response format

When the work is complete, report:
1. What was built.
2. Exact tests and browser checks actually performed.
3. Measured performance results, not estimates.
4. Screenshots and where they are stored.
5. Known limitations or failed checks.
6. ZIP file location and contents.
7. Git branch and commit hash, if applicable.

Never say “fully tested”, “production-ready”, “60 fps”, “all tests passed”, or “deployed” unless the evidence supports that exact claim.

Start now with repository inspection and a concise plan. Do not begin implementation until the plan is presented and approved, unless the user has explicitly authorized autonomous execution. Once approved, execute the phases sequentially and own the complete QA-and-repair cycle.
