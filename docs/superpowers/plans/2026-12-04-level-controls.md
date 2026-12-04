# Level Controls Implementation Plan

> **For agentic workers:** Execute natively in this session under the user's approval of both reset variants; update the checkboxes after verification.

**Goal:** Offer unrestricted mission selection, safe current-run restart and confirmed campaign-only progress reset.

**Architecture:** Extend the existing Campaign UI and lifecycle. Reuse mission initialization, keep the existing storage key, and expose all ready chapter regions without falsifying completed mission records.

**Tech Stack:** Existing browser ES modules, native HTML dialog, Node built-in test, Playwright CLI.

**Spec:** `docs/superpowers/specs/2026-12-04-level-controls-design.md`

## Global Constraints

- Preserve graphics, asset loading and unrelated save keys.
- No new dependencies, scene reloads or download loops for resetting/selecting levels.
- Full progress reset requires explicit confirmation; cancel must leave the current run and save unchanged.
- Keep checkpoint return on R distinct from restarting a mission.

## Review Focus

- Choosing a late chapter or challenge on a fresh save must work and not trigger the old region wall.
- Restart must discard pending completion and old checkpoints without lowering saved best scores.
- Reset cancellation must restore the previous overlay, pause state and keyboard focus.
- Confirmed reset must persist an empty campaign without deleting collections or free-flight state.
- Returning from a preview/selector during an active mission must resume the original run safely.

## Task 1: Mission access and reset lifecycle

**Files:** `src/game/campaign.js`, `tests/campaign.test.mjs`.

**Interfaces:** `missionUnlocked(id)`, `restartMission()`, `requestProgressReset()`, `cancelProgressReset()`, `confirmProgressReset()`.

- [x] Add failing tests for all 17 missions, available airspace, restart, reset confirmation/cancellation and save isolation.
- [x] Implement mission availability, safe restart and campaign-only reset through the existing lifecycle.
- [x] Run the focused tests and preserve checkpoint-return behavior.

## Task 2: Reachable UI controls

**Files:** `src/game/campaign.js`, `src/main.js`, `index.html`, `src/ui/campaign.css`.

- [x] Add the title selector entry and always-accessible pause selector; preserve the selected chapter and current run when cancelling.
- [x] Add progress reset buttons and a native confirmation dialog with cancel focus and Escape support.
- [x] Refresh changed module/style entry versions and document the controls in `README.md`.

## Task 3: Verify and publish

- [x] Run all unit tests, syntax checks and staged whitespace checks.
- [x] Use an isolated browser to select a late main mission and challenge from a fresh save, restart with dirty run state, cancel and confirm full reset, and verify unrelated storage survives.
- [x] Inspect selector/confirmation screenshots and both desktop and narrow layout.
- [x] Commit and publish the verified changes through the existing Pages deployment; verify the served new files.

## Verified results

- 48 unit tests passed; JS syntax and whitespace checks passed.
- Isolated browser: all 17 missions have real start pads and selectable cards; late-chapter challenge, restart, selection cancellation, reset cancellation/confirmation and save persistence passed.
- Collection, kickflip and free-flight saves survived campaign reset. Selection from free flight correctly entered campaign mode.
- Desktop, 390px selector and confirmation screenshots inspected; no uncaught browser errors.
- Existing asset loading is unchanged. Publication and served-file verification are reported in the final chat response.
