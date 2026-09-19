# Main Parity Port to Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring every production, capacity, security, and behavior improvement from `main` into `feat/onboarding-ui-redesign` without replacing the redesign branch's mobile-first markup or category flow.

**Architecture:** Port by responsibility instead of merging branches. Server/data files that do not encode the redesign layout are transplanted from `main` with their tests; overlapping React screens keep the redesign markup and receive only the new behavior. Each slice starts by bringing over the relevant regression tests and observing the expected failure before production code changes.

**Tech Stack:** Next.js 16.3.5, React 19.2, TypeScript 5, Vitest 4, Zod 4, Tailwind CSS 4, `react-international-phone` 4.8.

**Spec:** `docs/superpowers/specs/2026-09-19-main-parity-port-design.md`

## Global Constraints

- Work only in `C:/Project/carbon_calculator-ui-redesign` on `feat/onboarding-ui-redesign`; leave `main` untouched.
- Do not merge `main` wholesale and do not replace redesign markup for `Wizard`, `About`, `Ground`, `Flight`, `Hotel`, `Review`, or `Result`.
- `/api/submit` accepts Turnstile only when the verdict is `"pass"`; `"unreachable"` is rejected and logged unless `TURNSTILE_REQUIRED="false"`.
- `/api/verify-turnstile` returns HTTP 200 without a ticket for `"unreachable"`.
- `fetchFreshRateCard` and `RATE_CARD_TAG` remain exported from `ratecard-cache.ts` for `/api/revalidate`.
- `Search more` remains backed by Apps Script/Google; ORS/OSRM are distance providers only.
- The phone country dropdown must not be clipped by an `overflow-hidden` wrapper.
- Changing a Vercel environment variable requires a new deployment; the kill-switch is not instantaneous.
- Preserve redesign-only environment variables: `PHOTON_BASE_URL`, `NEXT_PUBLIC_MAP_TILE_URL`, and `NEXT_PUBLIC_MAP_TILE_ATTRIBUTION`.
- Configuration/dependency-lock edits are verification-only exceptions to TDD; every runtime behavior change follows red-green-refactor.

## Review Focus

- Cloudflare is unreachable: pre-verification issues no ticket and final submit fails closed unless the explicit kill-switch is deployed.
- Many guests share one venue IP: configured limits permit the documented 150/60/200 request bursts without silently reverting to old values.
- Apps Script and both road providers fail: the client computes haversine, marks `distanceSource: "haversine"`, and never asks for manual kilometres.
- The phone field opens its country list outside the rounded input boundary and emits clean Indonesian E.164 values.
- Optimistic submit returns before the background Apps Script write, retries five times, and has enough Vercel execution time for `after()`.

---

### Task 1: Pin the Test Harness and Phone Dependency

**Files:**
- Modify: `web/package.json`
- Modify: `web/package-lock.json`
- Modify: `web/vitest.config.mts`
- Modify: `web/.env.example`

**Interfaces:**
- Consumes: the existing Vitest configuration and redesign-only environment variables.
- Produces: `react-international-phone@^4.8.0`, `testTimeout: 20_000`, and documented `ORS_API_KEY`, `ENABLE_DISTANCE_FALLBACK`, and `TURNSTILE_REQUIRED` settings.

- [ ] **Step 1: Install the exact phone dependency**

```powershell
npm install react-international-phone@^4.8.0
```

- [ ] **Step 2: Extend the Vitest timeout without changing the other test settings**

```ts
test: {
  environment: "jsdom",
  globals: true,
  setupFiles: ["tests/setup.ts"],
  testTimeout: 20_000,
}
```

- [ ] **Step 3: Merge environment documentation instead of replacing it**

Keep the three redesign variables and add:

```dotenv
TURNSTILE_REQUIRED=
ORS_API_KEY=
ENABLE_DISTANCE_FALLBACK=true
```

State that Vercel environment changes require redeployment. Remove any claim that a dashboard edit affects the running deployment immediately.

- [ ] **Step 4: Verify configuration parses**

Run: `npm test -- --run tests/smoke.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add web/package.json web/package-lock.json web/vitest.config.mts web/.env.example
git commit -m "chore: prepare redesign parity dependencies"
```

### Task 2: Port Bundled Rate Card and Airport Data

**Files:**
- Create: `web/src/lib/airports-snapshot.json`
- Modify: `web/src/lib/airports.ts`
- Modify: `web/src/lib/ratecard-cache.ts`
- Modify: `web/src/lib/ratecard-snapshot.ts`
- Modify: `web/app/api/airports/route.ts`
- Test: `web/tests/airports.test.ts`
- Test: `web/tests/api-airports.test.ts`
- Test: `web/tests/airports-cache.test.ts`
- Test: `web/tests/ratecard-cache.test.ts`
- Test: `web/tests/ratecard-snapshot.test.ts`
- Test: `web/tests/api-revalidate.test.ts`

**Interfaces:**
- Produces: `defaultAirports(list, limit)`, snapshot-backed `getAirports()`, snapshot-backed `getRateCard()`, and preserved `fetchFreshRateCard()`/`RATE_CARD_TAG` exports.

- [ ] **Step 1: Port the main-branch data regression tests first**

Copy the current `main` assertions for default Indonesian large airports, short-query API responses, no gateway read for ordinary rate-card calculation, corrected provenance, and `/api/revalidate` exports.

- [ ] **Step 2: Run the focused tests and confirm RED**

Run: `npm test -- tests/airports.test.ts tests/api-airports.test.ts tests/airports-cache.test.ts tests/ratecard-cache.test.ts tests/ratecard-snapshot.test.ts tests/api-revalidate.test.ts`

Expected: FAIL because the bundled airport snapshot/default list and snapshot-primary rate card are absent.

- [ ] **Step 3: Port the bundled data and minimal implementation**

Implement the stable interfaces:

```ts
export function defaultAirports(list: Airport[], limit = 50): Airport[] {
  const large = list.filter((airport) => airport.type === "large_airport");
  const indonesia = large
    .filter((airport) => airport.country === "Indonesia")
    .sort((a, b) => a.city.localeCompare(b.city));
  const rest = large
    .filter((airport) => airport.country !== "Indonesia")
    .sort((a, b) => a.city.localeCompare(b.city));
  return [...indonesia, ...rest].slice(0, limit);
}

export const RATE_CARD_TAG = "rate-card";
export async function fetchFreshRateCard(): Promise<RateCard> { /* direct validated gateway read */ }
export async function getRateCard(): Promise<RateCard> {
  return { ...buildRateCard(SNAPSHOT_ROWS), source: "live" };
}
```

Use the exact 4,038-airport JSON snapshot and corrected rate-card snapshot from `main`. Do not remove the two exports consumed by `/api/revalidate`.

- [ ] **Step 4: Run focused tests and confirm GREEN**

Run the Task 2 command again.

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add web/src/lib/airports-snapshot.json web/src/lib/airports.ts web/src/lib/ratecard-cache.ts web/src/lib/ratecard-snapshot.ts web/app/api/airports/route.ts web/tests/airports.test.ts web/tests/api-airports.test.ts web/tests/airports-cache.test.ts web/tests/ratecard-cache.test.ts web/tests/ratecard-snapshot.test.ts web/tests/api-revalidate.test.ts
git commit -m "feat: bundle calculator reference data"
```

### Task 3: Port Resilient Distance Calculation and Review Metadata

**Files:**
- Modify: `web/src/lib/distance.ts`
- Modify: `web/app/api/distance/route.ts`
- Modify: `web/src/lib/schema.ts`
- Modify: `web/src/lib/rows.ts`
- Modify: `web/src/features/calculator/screens/Ground.tsx`
- Test: `web/tests/distance.test.ts`
- Test: `web/tests/api-distance.test.ts`
- Test: `web/tests/schema.test.ts`
- Test: `web/tests/rows.test.ts`
- Test: `web/tests/ground-distance-race.test.tsx`

**Interfaces:**
- Produces: server provider chain ORS → OSRM → Apps Script, 30-day coordinate-rounded cache, and client haversine fallback marked as `distanceSource: "haversine"`.

- [ ] **Step 1: Port provider-chain, haversine, and metadata tests**

Include assertions for the fallback gate, provider order, 4-decimal cache inputs, every-provider failure, stale error clearing, and distinct `manual` versus `haversine` review reasons.

- [ ] **Step 2: Run focused tests and confirm RED**

Run: `npm test -- tests/distance.test.ts tests/api-distance.test.ts tests/schema.test.ts tests/rows.test.ts tests/ground-distance-race.test.tsx`

Expected: FAIL for missing provider chain and unsupported `haversine` source.

- [ ] **Step 3: Port server distance behavior**

```ts
function providerChain() {
  return process.env.ENABLE_DISTANCE_FALLBACK === "true"
    ? [fetchOrsMeters, fetchOsrmMeters, fetchAppsScriptMeters]
    : [fetchAppsScriptMeters];
}

const cachedGetDistanceKm = unstable_cache(getDistanceKmUncached, ["route-km"], {
  tags: ["route"],
  revalidate: 2_592_000,
});
```

Set `export const maxDuration = 60` in the distance route and its per-IP limit to 150/minute.

- [ ] **Step 4: Adapt Ground behavior without replacing redesign markup**

On route failure, calculate `haversineKm(from, to)`, persist it as `distanceSource: "haversine"`, render only `(estimated)`, and remove every manual-kilometres input path.

- [ ] **Step 5: Run focused tests and confirm GREEN**

Run the Task 3 command again.

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add web/src/lib/distance.ts web/app/api/distance/route.ts web/src/lib/schema.ts web/src/lib/rows.ts web/src/features/calculator/screens/Ground.tsx web/tests/distance.test.ts web/tests/api-distance.test.ts web/tests/schema.test.ts web/tests/rows.test.ts web/tests/ground-distance-race.test.tsx
git commit -m "feat: harden distance calculation fallbacks"
```

### Task 4: Port Turnstile Fail-Closed Security and Venue Capacity

**Files:**
- Modify: `web/src/lib/turnstile.ts`
- Modify: `web/app/api/submit/route.ts`
- Modify: `web/app/api/verify-turnstile/route.ts`
- Modify: `web/app/api/geocode/route.ts`
- Modify: `web/app/api/airports/route.ts`
- Modify: `web/app/api/distance/route.ts`
- Test: `web/tests/turnstile.test.ts`
- Test: `web/tests/api-verify-turnstile.test.ts`
- Test: `web/tests/submit.test.ts`
- Create: `web/tests/event-capacity.test.ts`

**Interfaces:**
- Produces: `TurnstileVerdict = "pass" | "fail" | "unreachable"`, fail-closed submit, ticketless pre-verification on outage, and venue-safe rate limits.

- [ ] **Step 1: Port security and real-limiter tests first**

The decisive submit test must assert:

```ts
verifyTurnstile.mockResolvedValue("unreachable");
const response = await POST(req({ turnstileToken: "ok", payload }));
expect(response.status).toBe(400);
expect(callGateway).not.toHaveBeenCalled();
```

The pre-verification test must assert HTTP 200 with no `ticket`. `event-capacity.test.ts` must exercise the real limiter at 150 geocode/distance, 200 airports, and 60 submit/verify requests from one IP.

- [ ] **Step 2: Run focused tests and confirm RED**

Run: `npm test -- tests/turnstile.test.ts tests/api-verify-turnstile.test.ts tests/submit.test.ts tests/event-capacity.test.ts`

Expected: FAIL because the redesign still uses a boolean verdict and old limits.

- [ ] **Step 3: Implement the verdict and route contracts**

```ts
export type TurnstileVerdict = "pass" | "fail" | "unreachable";

// submit route
if (process.env.TURNSTILE_REQUIRED !== "false") {
  const verdict = await verifyTurnstile(token, ip);
  if (verdict === "unreachable") console.warn("[submit] Cloudflare tidak terjangkau; submit ditolak");
  if (verdict !== "pass") return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 400 });
}

// verify-turnstile route
if (verdict === "fail") return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 400 });
if (verdict === "unreachable") return NextResponse.json({ ok: true });
```

Preserve valid local-ticket short-circuiting. Correct the stale source comment that says the Vercel environment changes without redeployment.

- [ ] **Step 4: Apply the documented rate limits**

Use geocode typed/reverse 150, Google `Search more` 40, distance 150, airports 200, submit 60, and verify 60 per minute. Do not route `Search more` through ORS.

- [ ] **Step 5: Run focused tests and confirm GREEN**

Run the Task 4 command again.

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add web/src/lib/turnstile.ts web/app/api/submit/route.ts web/app/api/verify-turnstile/route.ts web/app/api/geocode/route.ts web/app/api/airports/route.ts web/app/api/distance/route.ts web/tests/turnstile.test.ts web/tests/api-verify-turnstile.test.ts web/tests/submit.test.ts web/tests/event-capacity.test.ts
git commit -m "fix: fail closed and support venue traffic"
```

### Task 5: Port Optimistic Background Submission Runtime

**Files:**
- Modify: `web/app/api/submit/route.ts`
- Modify: `web/app/api/geocode/route.ts`
- Modify: `web/app/api/distance/route.ts`
- Test: `web/tests/submit.test.ts`

**Interfaces:**
- Produces: immediate successful response after local validation/calculation, background `stage` write through `after()`, five attempts, and route duration exports.

- [ ] **Step 1: Port optimistic-submit tests first**

Assert that response creation does not await `callGateway("stage")`, the captured `after()` callback retries five times, and the final background failure is logged with the submission ID.

- [ ] **Step 2: Run submit tests and confirm RED**

Run: `npm test -- tests/submit.test.ts`

Expected: FAIL because the redesign waits for the gateway and retries only three times.

- [ ] **Step 3: Implement the background contract**

```ts
import { after, NextResponse } from "next/server";
// Five 30-second gateway timeouts plus retry backoff require more than 120 seconds.
export const maxDuration = 300;
const ATTEMPTS = 5;

after(async () => {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try { await callGateway("stage", body); return; }
    catch (error) {
      if (attempt === ATTEMPTS) console.error("[submit] background stage failed", id, error);
      else await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
});
return NextResponse.json({ ok: true, submissionId: id, result: roundedKg(computed) });
```

Set geocode `maxDuration = 45`; keep distance at 60.

- [ ] **Step 4: Run submit/API tests and confirm GREEN**

Run: `npm test -- tests/submit.test.ts tests/api-geocode.test.ts tests/api-distance.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add web/app/api/submit/route.ts web/app/api/geocode/route.ts web/app/api/distance/route.ts web/tests/submit.test.ts
git commit -m "feat: stage submissions in the background"
```

### Task 6: Adapt Main UI Behaviors into Redesign Components

**Files:**
- Modify: `web/src/features/calculator/screens/About.tsx`
- Modify: `web/src/features/calculator/components/AirportSelect.tsx`
- Modify: `web/src/features/calculator/screens/Flight.tsx`
- Modify: `web/src/features/calculator/components/TurnstileWidget.tsx`
- Modify: `web/src/features/calculator/screens/Review.tsx`
- Modify: `web/src/features/calculator/screens/Result.tsx`
- Modify: `web/src/lib/funfacts.ts`
- Test: `web/tests/about.test.tsx`
- Test: `web/tests/airport-select.test.tsx`
- Test: `web/tests/flight-airport-pick.test.tsx`
- Test: `web/tests/turnstile-widget.test.tsx`
- Test: `web/tests/review-turnstile-unavailable.test.tsx`
- Test: `web/tests/funfacts.test.ts`
- Test: `web/tests/screens.test.tsx`

**Interfaces:**
- Produces: Indonesian country-code phone input, focus-open airport combobox using bundled defaults, 8-second Turnstile-unavailable signal, conditional review messaging, and all-five-facts result carousel.

- [ ] **Step 1: Port behavior tests first**

Add assertions for E.164 output, visible country menu, default airport list on focus, CGK-first flight destination behavior where required by redesign, keyboard/outside-click behavior, delayed Turnstile unavailable state, no premature review warning, and carousel traversal across all five facts.

- [ ] **Step 2: Run focused tests and confirm RED**

Run: `npm test -- tests/about.test.tsx tests/airport-select.test.tsx tests/flight-airport-pick.test.tsx tests/turnstile-widget.test.tsx tests/review-turnstile-unavailable.test.tsx tests/funfacts.test.ts tests/screens.test.tsx`

Expected: FAIL on the new phone widget, timeout callback, and result carousel while existing redesign keyboard tests remain green.

- [ ] **Step 3: Adapt the phone field while preserving redesign layout**

```tsx
<PhoneInput
  defaultCountry="id"
  value={value.phoneNumber}
  onChange={(phone) => onChange({ phoneNumber: phone })}
  inputProps={{ autoComplete: "tel", "aria-invalid": Boolean(errors.phoneNumber) }}
/>
```

Import the package CSS. Style the input without putting `overflow-hidden` on the `PhoneInput` wrapper or any ancestor that must allow the country dropdown to escape.

- [ ] **Step 4: Adapt airport, Turnstile, review, and result behavior**

Retain the redesign combobox ARIA/keyboard implementation and feed it `defaultAirports()` on focus. Add `onUnavailable` after eight seconds to the widget. Show the network guidance only after an actual failed submission. Use `allFunFactSentences()` for the carousel in fixed order.

- [ ] **Step 5: Run focused tests and confirm GREEN**

Run the Task 6 command again.

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add web/src/features/calculator/screens/About.tsx web/src/features/calculator/components/AirportSelect.tsx web/src/features/calculator/screens/Flight.tsx web/src/features/calculator/components/TurnstileWidget.tsx web/src/features/calculator/screens/Review.tsx web/src/features/calculator/screens/Result.tsx web/src/lib/funfacts.ts web/tests/about.test.tsx web/tests/airport-select.test.tsx web/tests/flight-airport-pick.test.tsx web/tests/turnstile-widget.test.tsx web/tests/review-turnstile-unavailable.test.tsx web/tests/funfacts.test.ts web/tests/screens.test.tsx
git commit -m "feat: port resilient calculator UI behavior"
```

### Task 7: Full Regression and Operational Verification

**Files:**
- Modify if needed: `PORT_TO_REDESIGN.md` or the final handoff notes

**Interfaces:**
- Consumes: every prior task.
- Produces: a verified redesign branch ready for the next visual redesign task.

- [ ] **Step 1: Run the complete automated suite**

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

Expected: all tests pass, TypeScript and ESLint report zero errors, and production build succeeds. A Google Fonts network failure must be reported separately rather than described as a code pass.

- [ ] **Step 2: Inspect parity and branch cleanliness**

```powershell
git status --short --branch
git diff --check
git log --oneline --decorate -10
```

Expected: no unintended edits, no whitespace errors, and commits only on `feat/onboarding-ui-redesign`.

- [ ] **Step 3: Manually verify the high-risk flow**

Run one submission containing ground, flight, and hotel data. Confirm the UI result appears immediately and the Apps Script staging/sheet row actually lands afterward. Verify the country dropdown is not clipped and airport defaults appear on focus.

- [ ] **Step 4: Record deployment prerequisites**

The handoff must state that Fluid Compute is required for the route durations and that any `TURNSTILE_REQUIRED` change needs a redeploy taking roughly 1–3 minutes.

- [ ] **Step 5: Final commit only if verification produced documentation edits**

```powershell
git add PORT_TO_REDESIGN.md
git commit -m "docs: record redesign parity verification"
```
