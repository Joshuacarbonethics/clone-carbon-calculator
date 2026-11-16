# Travel Forms and Review UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Match Flight, Hotel, and Review to the approved compact CarbonEthics UI and add the approved Review editing/category flow.

**Architecture:** Keep persisted submission data unchanged. Resolve airport presentation and route distance from the existing `airportCache`, restyle Flight/Hotel with the existing Ground primitives, and replace Review's string lists with typed display rows while leaving its security/submission path intact.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-09-20-travel-review-ui.md`

## Global Constraints

- Work only on `feat/onboarding-ui-redesign` in the linked worktree.
- Preserve API payloads, calculation, autosave, completion, and Turnstile behavior.
- Keep the 430px portrait layout and existing brand assets/tokens.
- Follow red-green-refactor for each behavior change.

## Review Focus

- A restored flight whose IATA exists but cache entry is missing must still render a usable code and picker.
- Selecting an airport must still cache the full airport while persisting only its IATA code.
- A stopped route must sum `from → via` and `via → to` rather than `from → to`.
- Review actions must stay disabled during an in-flight submission.
- Adding/deselecting a category from Review must retain the current data-clearing semantics.

---

### Task 1: Compact Air Travel and airport presentation

**Files:**
- Modify: `web/src/features/calculator/components/AirportSelect.tsx`
- Modify: `web/src/features/calculator/screens/Flight.tsx`
- Modify: `web/src/features/calculator/Wizard.tsx`
- Test: `web/tests/airport-select.test.tsx`
- Test: `web/tests/flight-airport-pick.test.tsx`
- Test: `web/tests/screens.test.tsx`

**Interfaces:**
- Consumes: `Draft.airportCache: Record<string, Airport>` and `haversineKm(a, b): number`.
- Produces: `AirportSelect.selectedAirport?: Airport` and `Flight.airportCache?: Record<string, Airport>`.

- [ ] **Step 1: Write failing airport display and interaction tests**

Add tests rendering `AirportSelect` with `value="UPG"` and `selectedAirport.city="Makassar"`; assert `Makassar (UPG)` is visible and clicking the selected control calls `onChange("")` then focuses the combobox.

- [ ] **Step 2: Run the focused AirportSelect tests**

Run: `npm test -- airport-select.test.tsx`

Expected: FAIL because `selectedAirport` and the full-control behavior do not exist.

- [ ] **Step 3: Implement the selected airport control**

Add `selectedAirport?: Airport`, derive `selectedAirport ? `${selectedAirport.city} (${value})` : value`, and render the selected state as one full-width button with a chevron. Reuse the existing clear/open/focus behavior.

- [ ] **Step 4: Write failing Flight layout and distance tests**

Assert the heading is `Air Travel`, `+ Add another flight` is above the card, the selected airport labels use `City (IATA)`, and a route with cached coordinates renders the expected `km each way` value.

- [ ] **Step 5: Run focused Flight tests**

Run: `npm test -- flight-airport-pick.test.tsx screens.test.tsx`

Expected: FAIL on the new compact layout, airport labels, and distance.

- [ ] **Step 6: Implement compact Flight**

Pass `airportCache` from Wizard, use Ground's compact header/card/action classes, pass cached airports to every `AirportSelect`, and compute direct/stopped distance from cached coordinates with `haversineKm`.

- [ ] **Step 7: Verify Task 1**

Run: `npm test -- airport-select.test.tsx flight-airport-pick.test.tsx screens.test.tsx`

Expected: PASS.

### Task 2: Compact Hotel

**Files:**
- Modify: `web/src/features/calculator/screens/Hotel.tsx`
- Test: `web/tests/screens.test.tsx`

**Interfaces:**
- Consumes: existing `Hotel` props, `ChipGroup`, `Field`, and `CarbonFooter`.
- Produces: unchanged hotel values and callbacks with compact presentation.

- [ ] **Step 1: Write failing Hotel layout tests**

Assert the compact `Hotel Stays` heading, top-right `+ Add another stay`, compact card, and absence of the old full-width dashed add control.

- [ ] **Step 2: Run the focused test**

Run: `npm test -- screens.test.tsx`

Expected: FAIL on the new Hotel presentation.

- [ ] **Step 3: Implement compact Hotel**

Apply Ground's header/card/action typography and spacing; keep all inputs, numeric limits, validation, autosave, and footer logic unchanged.

- [ ] **Step 4: Verify Task 2**

Run: `npm test -- screens.test.tsx`

Expected: PASS.

### Task 3: Structured Review and edit/category flow

**Files:**
- Modify: `web/src/features/calculator/screens/Review.tsx`
- Modify: `web/src/features/calculator/Wizard.tsx`
- Modify: `web/src/features/calculator/state.ts`
- Test: `web/tests/review.test.tsx`
- Test: `web/tests/wizard-state.test.ts`
- Test: `web/tests/wizard-profile-flow.test.tsx`

**Interfaces:**
- Consumes: `Review.draft`, `Review.onEdit(step)`, and existing category modal state.
- Produces: `Review.onAddCategory(): void`; editing About/travel and continuing returns to Review.

- [ ] **Step 1: Write failing Review presentation/action tests**

Assert labeled profile and flight rows, item badges, pencil `Edit` actions, `+ Add new`, and disabled edit/add actions while submission is pending.

- [ ] **Step 2: Write failing reducer/integration flow tests**

Change the About edit expectation to direct Review return. Add a Wizard test that `+ Add new` opens `Add category`, and that section Edit opens its form then Continue returns to Review.

- [ ] **Step 3: Run focused Review and Wizard tests**

Run: `npm test -- review.test.tsx wizard-state.test.ts wizard-profile-flow.test.tsx`

Expected: FAIL because structured rows, `onAddCategory`, and direct About return do not exist.

- [ ] **Step 4: Implement Review UI and navigation**

Replace line arrays with row-card data, add the exact underlined actions, preserve Turnstile/submission code, pass `onAddCategory` from Wizard, and remove the reducer's About-to-Modes edit exception.

- [ ] **Step 5: Verify Task 3**

Run: `npm test -- review.test.tsx wizard-state.test.ts wizard-profile-flow.test.tsx`

Expected: PASS.

- [ ] **Step 6: Verify the whole application**

Run: `npm test`

Expected: all tests pass.

Run: `npm run typecheck && npm run lint && npm run build`

Expected: typecheck/build pass and lint has no errors.

