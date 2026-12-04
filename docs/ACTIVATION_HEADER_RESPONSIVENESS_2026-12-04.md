# Activation Header Responsiveness - December 4, 2026

## Scope

Correct right-side clipping above the level cards in F-Freedom activation/level
management and Freedom Plus activation. This is a presentation-only correction.
The runtime change is confined to
`src/Pages/ActivationCenter/ActivationCenterPage.css`.

Baseline frontend commit: `e76c089174b6a0b048d10b1891f015cadf0e7e42`.
Routes: `/activation`, `/ref/:refCode`, and `/freedom-plus/activation`.
Registration, activation, prices, financial state, contracts, ABIs, backend,
provider configuration, and deployment environment variables are unchanged.

## Confirmed Cause

The populated shared progression track has a max-content minimum width and
minimum-width columns/items. The activation header's single `1fr` grid column
could therefore expand to the track's intrinsic minimum. Application-shell
overflow clipping hid the right side instead of making that content responsive.

Eight baseline cases reproduced the defect: both programs, registered and
unregistered, at 320px and 390px. At 320px, the F-Freedom visual panel expanded
to 660px and its progression track measured 596px. The problem was not a
registration or blockchain failure.

The earlier production-hotfix fixture supplied an empty Freedom Plus track.
It has been corrected to render all seven actual levels, closing that test gap.

## Correction

- Constrain the header grid and its children with shrinkable tracks/minimums.
- Scope a wrapping progression grid to activation headers only. Preserve every
  level, status and marker; remove decorative connectors that would be misleading
  when rows wrap. Other chart instances retain their existing styling.
- Allow visual-header labels, notices, referral details and buttons to wrap.
- Use a fixed rem-based mobile heading size rather than viewport-scaled type.
- Do not conceal the defect by adding overflow clipping or removing information.

## Validation

The isolated browser fixture renders the real Freedom Plus component and extracts
the actual F-Freedom header/helper JSX from source. It uses synthetic account data,
inert action handlers and blocked external networking, not real wallet sessions.

- Baseline: 8/8 cases reproduced clipping; no browser errors or external requests.
- Corrected headers: 328/328 cases passed with no detected out-of-viewport elements
  or horizontally clipped text, no browser errors and no external requests.
- Widths: 320, 360, 390, 430, 768, 844, 1024 and 1440 pixels.
- Locales: English, Chinese, Italian and Persian, including RTL layout.
- States: registered, unregistered, error, long values and disconnected.
- Additional 390px cases use a 24px root font (150% of the normal root font).
- Dark and light themes covered; all ten F-Freedom/seven Freedom Plus markers
  asserted whenever the connected header is rendered.
- Existing production-hotfix browser suite: 6/6 cases passed at 320/390/1440px
  in English and Chinese, with the populated progression track.
- Full frontend test suite: 231 passed, zero failed.
- Production Vite build passed (4,007 modules); existing large-chunk warnings
  remain. Output: `_build-verification/activation-header-2026-12-04/`.
- `git diff --check`: passed; Git reports only its existing line-ending warnings.
- Screenshots inspected for both mobile programs and desktop layout.

Browser coverage is local installed Chrome, not a claim of physical-device Safari
testing or a new live transaction audit. The layout fixture does not validate
contract state or backend synchronization. A first post-fix screenshot run timed
out waiting for layout stability; the completed run disables screenshot animations.

Evidence under the workspace root:

- `_ui-verification/activation-header-2026-12-03/before-1796309897556/`
- `_ui-verification/activation-header-2026-12-03/after-1796375282270/`
- `_ui-verification/production-hotfix-2026-12-03/`

Reproduce from the frontend repository using an installed Playwright module path:

```powershell
node test/verifyActivationHeaderBrowser.mjs <playwright-module-path>
node test/verifyProductionHotfixBrowser.mjs <playwright-module-path>
node --test --test-concurrency=4 test/*.test.js
```

## Release State

Local changes only at the time of this report. No production deployment, backend
restart, environment change, blockchain transaction or database modification was
performed for this correction. The production build passed, but build/test success
alone is not deployment evidence.
