# Main-to-Redesign Parity Port Design

## Intent

Before continuing the visual redesign, make `feat/onboarding-ui-redesign` functionally equivalent to the current `main` branch for production reliability, venue capacity, security, and calculator behavior. The current design language and mobile-first category flow remain owned by the redesign branch.

## Integration Strategy

Do not merge `main` wholesale. The branches share history but have intentionally divergent React markup, and several `main` changes originally came from the redesign branch. Port changes in testable slices:

1. bundled reference data;
2. distance and submission infrastructure;
3. API security and venue limits;
4. behavior-only React adaptations;
5. full regression and operational verification.

Server/data modules may be transplanted from `main` when their interfaces match. Overlapping React screens must be adapted manually so their markup, responsive portrait shell, category navigation, and existing keyboard behavior are preserved.

## Required Server and Data Behavior

- Rate-card calculation uses the bundled snapshot as its primary source and reports it as the intended live baseline. `fetchFreshRateCard` and `RATE_CARD_TAG` remain exported because `/api/revalidate` imports them.
- Airports come from the bundled 4,038-row snapshot. Focusing an empty airport field can show `defaultAirports()`, with Indonesian large airports before other large airports.
- Road distance uses Apps Script only unless `ENABLE_DISTANCE_FALLBACK="true"`; when enabled, the order is ORS, OSRM, then Apps Script. Results are cached for 30 days using coordinates rounded to four decimals.
- If every server distance provider fails, the browser computes haversine automatically, labels it as estimated, and submits `distanceSource: "haversine"`. No manual-kilometres field is shown.
- Submission responds after local verification/calculation and schedules the Apps Script `stage` write through `after()`. The background write makes five attempts.
- Vercel duration exports are submit 300 seconds, distance 60 seconds, and geocode 45 seconds. Submit needs room for five 30-second gateway timeouts plus retry backoff, so Fluid Compute must be enabled.

## Security and Capacity

- Turnstile returns `"pass" | "fail" | "unreachable"`.
- `/api/submit` accepts only `"pass"`; `"unreachable"` is logged and rejected. The only bypass is the explicit deployed setting `TURNSTILE_REQUIRED="false"`.
- `/api/verify-turnstile` maps `"fail"` to HTTP 400 and `"unreachable"` to HTTP 200 without issuing a ticket.
- Changing Vercel environment variables affects a new deployment, not the already-running deployment. The emergency switch therefore takes roughly 1–3 minutes to redeploy.
- Per-minute shared-IP limits are: typed geocode 150, Google `Search more` 40, reverse geocode 150, distance 150, airports 200, submit 60, and verify 60.
- `Search more` continues to call Apps Script/Google. ORS and OSRM are never substituted for Indonesian address search.

## Required UI Behavior

- About uses `react-international-phone` with Indonesia selected by default and stores clean E.164 values. No wrapper that contains the country menu may clip it with `overflow-hidden`.
- The redesign's airport combobox keeps its current ARIA and keyboard behavior, while gaining the bundled focus-open default list.
- The Turnstile widget reports unavailable after eight seconds. Review shows network guidance only after a real submission failure, so an active kill-switch does not produce a misleading warning.
- Result displays all five footprint comparisons in a deterministic carousel.
- Existing redesign behavior remains unchanged where it is already equal or better: Photon-to-Google escalation, additive `Search more`, reverse-geocode coordinates, race protection, live footer total, category completion, and selected-category navigation.

## Testing and Completion

- Runtime behavior is ported test-first. Important main-branch regression coverage, including `event-capacity.test.ts` and the fail-closed cases in `submit.test.ts`, moves with the code.
- `vitest.config.mts` uses `testTimeout: 20_000` when the phone selector dependency is added.
- Completion requires the complete Vitest suite, TypeScript, ESLint, and production build to pass.
- A manual ground + flight + hotel submission must be checked through to an actual Apps Script/sheet row. The optimistic result screen alone is not proof that persistence succeeded.

## Non-Goals

- Do not continue visual redesign work in this port.
- Do not implement the pending compact Flight/Hotel “Add another” control yet.
- Do not modify Apps Script identity-column logic, which is already identical across the branches.
- Do not replace redesign-only Photon or map environment variables.
