# GitHub Pages Performance Implementation Plan

> **For agentic workers:** Execute the approved tasks natively in this session; use the checkboxes to record verified completion.

**Goal:** Reduce initial resource transfer and recover from unavailable asset origins without changing game quality.

**Architecture:** Keep the existing static ES module deployment. Add a lossless, content-addressed terrain representation with raw-file fallback; use a narrowly scoped asset fetch wrapper with origin failover and idle timeouts.

**Tech Stack:** Browser ES modules, native Fetch/Streams/DecompressionStream, Node built-in zlib/crypto/test, Playwright CLI.

**Spec:** `docs/superpowers/specs/2026-12-04-pages-performance-design.md`

## Global Constraints

- Preserve current graphics, gameplay, static deployment, and raw terrain input.
- Add no package dependencies or paid services.
- Preserve local/custom-domain asset paths and caller cancellation.
- Regenerated terrain must never select stale compressed terrain metadata.
- Implement natively in this session under the user's approval of the complete proposal.

## Review Focus

- A successful HTTP response can still fail while its body downloads; failover must cover the body.
- A slow progressing transfer must survive longer than the timeout duration.
- A Request followed by init overrides must retain those overrides on either origin.
- A browser/server may omit native decompression or already decode gzip; both need correct terrain.
- Terrain rebuilding may preserve metadata; invalidate compression metadata whenever original heights change.

## Task 1: Lossless terrain delivery

**Files:** `src/core/height-codec.js`, `src/core/heightmap.js`, `tools/terrain/compress.mjs`, `src/world/terrain.js`, `tools/town/fit_terrain.py`, `assets/terrain/meta.json`, generated terrain gzip, `package.json`, `tests/heightmap.test.mjs`.

**Interfaces:** `encodeHeightmap(bytes, size): Uint8Array`; `decodeHeightmap(bytes, size): Uint16Array`; `loadHeightmap(base, meta): Promise<Uint16Array>`.

- [x] Test row boundaries, uint16 extrema/wraparound, input validation, gzip corruption, raw fallback, server-side decompression, and exact restoration.
- [x] Implement the shared codec, loader and deterministic generator; register the compressed asset only after generation succeeds.
- [x] Wire terrain loading and clear old compression metadata in terrain fitting. Add `optimize:assets` and `test` npm scripts.
- [x] Generate the asset and verify its decoded SHA-256 matches the original and metadata.

## Task 2: Asset origin recovery

**Files:** `src/core/cdn.js`, `src/main.js`, `tests/cdn.test.mjs`.

**Interface:** `createAssetFetch(fetchImpl, pageURL, { headersTimeoutMs, idleTimeoutMs }): typeof fetch`.

- [x] Test Pages preference, raw preference, path/method scoping, init overrides, HTTP failures, interrupted/stalled bodies, progressing downloads, cancellation, and successful failover preference.
- [x] Replace forced raw routing with bounded requests and full-body recovery while preserving response metadata and request options.
- [x] Run `npm test`; inspect changes for memory, abort-listener and timer cleanup.

## Task 3: Startup and browser verification

**Files:** `index.html`, `README.md`, these implementation checkboxes.

- [x] Load the existing font stylesheet without blocking rendering and preload the three.js module entry/core.
- [x] Document the optimization command, fallback behavior, and measured transfer savings; revise the outdated download-size notice.
- [x] Run unit tests and syntax/whitespace checks.
- [x] Serve the repository under a project subpath and use Playwright to verify game readiness, both mode entries, compressed terrain use, and font-failure startup. Capture and inspect the resulting screen.
- [x] Report measured asset savings and verification results; distinguish local completion from publication.

## Verified results — 2026-12-04

- `npm test`: 26 passed, 0 failed. JS and Python syntax checks and `git diff --check` passed.
- Generated asset: 9,230,340 bytes; 33,554,432 original bytes restored exactly. The original terrain file is unchanged from HEAD.
- Playwright served workspace files under a simulated HTTPS Pages project path. Native browser fetch, CORS, decompression and WebGL ran normally; no public deployment or production timing measurement was performed.
- With Google Fonts deliberately held pending, the game reached its title with all 3 towns and 36 landing pads. Only the compressed heightmap was downloaded. Free exploration and the campaign briefing both opened, with no uncaught JS errors.
- A browser-level simulated connection reset recovered through the cross-origin raw route; the next asset used that working route directly.
- Title, free-flight and campaign screenshots were captured and inspected. Screenshots and smoke harnesses are local ignored artifacts under `.playwright-cli/`.
- The user authorized pushing the verified changes on 2026-12-04. Existing branch-based Pages deployment settings are unchanged; the resulting commit and deployment status are verified in the chat after publication.
