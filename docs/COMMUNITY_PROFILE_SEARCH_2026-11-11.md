# Community profile search navigation - 2026-11-11

## Report and confirmed cause

The Community lookup displayed "Community profile loaded." but remained on
Community. `handleViewProfile` resolved the address, switched SpaceContext to
visitor mode and closed the modal, but never navigated to `/account`. The
toast therefore announced completion before any Account data was loaded.

## Scoped fix

- After successful identity resolution, select the visitor wallet and navigate
  to `/account` with the existing `buildIdentityRouteState` helper.
- Preserve internal-navigation metadata and the resolved wallet/FFN identity.
- Remove the premature success toast; Account performs its existing data reads.
- Keep invalid or failed searches in the modal with an error.
- Ignore cancelled or superseded requests so a closed search cannot redirect
  later and an older response cannot replace a newer selection.
- Leave the connected wallet and read-only visitor restrictions unchanged.
- Keep Account's existing profile privacy checks and locked-profile rendering.

Runtime source changes: `src/Pages/Community/CommunityPage.jsx` and
`src/components/overlay/OverlayProvider.jsx`. Overlay close callbacks use the
current overlay list and run once, allowing an in-flight lookup to be cancelled
reliably when its modal closes.
No contracts, payments, balances, admin access, backend settings, staging
services, NFT schedules, translation content, or page redesign were changed.

## Verification

- `node --test test/communityProfileNavigation.test.js`: 4 passed, 0 failed.
  Executes the actual handler extracted through the existing Babel parser.
  Covers successful routing, failed/empty inputs, cancellation, and stale results.
- Browser regression runner: `test/verifyCommunityProfileBrowser.mjs`.
  Uses the actual Community and Account pages, identity resolver, SpaceContext,
  overlays and privacy code. API responses and wallet access are isolated test
  fixtures, not live transactions. Desktop (1440px) and mobile (390px) passed on
  December 3: address/ID/referral-link navigation, locked profiles, own-account
  return, lookup errors, and cancellation. No page errors or external requests.
- The full frontend suite passed (231 tests), including overlay-close coverage.
- Production-mode build passed. Live deployment verification is tracked separately
  in the December 3 release record.

The user-visible acceptance criterion is navigation to the selected user's
Account page, not merely a successful lookup notification. Locked accounts
must remain locked, and viewing someone else must never change the connected
wallet or grant transaction authority.
