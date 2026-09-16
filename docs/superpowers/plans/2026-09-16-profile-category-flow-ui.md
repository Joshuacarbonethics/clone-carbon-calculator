# Profile and Category Flow UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved About You, category-modal, dynamic journey navigation, live carbon footer, and Land Travel UI on the isolated redesign branch without changing carbon formulas.

**Architecture:** Keep `modes` as a wizard state but render it as a modal over About You. Store only submission data in `Submission`, keep a UI-only airport cache inside `Draft` for deterministic client previews, and derive selected journey steps from `Modes`. Shared header, navigation, modal, and footer components keep the visual system reusable while each travel screen retains ownership of its existing validation and local editing state.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Zod 4, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-09-16-profile-category-flow-ui-design.md`

## Global Constraints

- Work only on `feat/onboarding-ui-redesign`; `main` must retain the pre-redesign presentation.
- Integrate main commit `da45be8` before UI code, without duplicating or rewriting its Apps Script migration.
- Mobile fills `100dvh`; desktop uses a centered portrait frame capped at 430px on a plain white viewport with no decorative outer border.
- Organization is required free text, trimmed, maximum 120 characters.
- Phone is required in the new UI and must satisfy the shared permissive 6-30 character schema.
- The new UI must not populate `guestCategory`; legacy backend compatibility remains.
- Category order is always Ground, Flight, Hotel.
- Deselecting a category clears its stored items only after Save.
- Do not change emission factors, distance rules, round-trip assumptions, Apps Script formulas, or geocoding behavior.
- Preserve the current ground distance pending-request and stale-response protections.
- Use the supplied files in `web/public/5. Iconography/` and `web/public/Logo_Horizontal_White.png`.
- Before changing Next.js image or styling usage, read `web/node_modules/next/dist/docs/01-app/01-getting-started/12-images.md`, `web/node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md`, and `web/node_modules/next/dist/docs/01-app/01-getting-started/11-css.md`.

## File Map

**Create**

- `web/src/features/calculator/components/AppHeader.tsx` — shared navy logo header.
- `web/src/features/calculator/components/CategoryModal.tsx` — accessible temporary category editor.
- `web/src/features/calculator/components/JourneyProgress.tsx` — selected-only icon navigation with visited gating.
- `web/src/features/calculator/components/CarbonFooter.tsx` — footprint value and forward action.
- `web/src/lib/preview.ts` — pure browser-safe footprint preview built from the existing calculation functions.
- `web/tests/about.test.tsx` — profile-field rendering and validation.
- `web/tests/category-modal.test.tsx` — save/cancel/keyboard modal behavior.
- `web/tests/journey-progress.test.tsx` — filtering and click gating.
- `web/tests/preview.test.ts` — preview parity with server calculation.
- `web/tests/wizard-profile-flow.test.tsx` — end-to-end component flow across About, modal, and dynamic steps.

**Modify**

- `web/src/features/calculator/state.ts` — new-profile draft shape, UI-only airport cache defaults, selected-step helper.
- `web/src/features/calculator/Wizard.tsx` — shared portrait shell, modal composition, visited/resume navigation, preview callback.
- `web/src/features/calculator/screens/About.tsx` — four required fields and compact form UI.
- `web/src/features/calculator/screens/Modes.tsx` — thin adapter around `CategoryModal`.
- `web/src/features/calculator/screens/Ground.tsx` — approved Land Travel composition and Carbon Footer.
- `web/src/features/calculator/screens/Flight.tsx` — airport cache reporting and shared footer without redesigning its fields.
- `web/src/features/calculator/screens/Hotel.tsx` — shared footer without redesigning its fields.
- `web/src/features/calculator/screens/Review.tsx` — phone and organization instead of legacy guest category.
- `web/src/features/calculator/components/AirportSelect.tsx` — return the selected `Airport` object alongside IATA.
- `web/src/features/calculator/components/ChipGroup.tsx` — compact pills from the reference.
- `web/src/features/calculator/components/Field.tsx` — compact labels, spacing, and field error treatment.
- `web/src/features/calculator/components/PlaceField.tsx` — compact selected-location row styling only.
- `web/tests/screens.test.tsx` — Land Travel labels/actions and unchanged behavior.
- `web/tests/wizard-state.test.ts` — new draft defaults and selected journey-step order.
- `web/tests/wizard-focus.test.tsx` — modal focus expectation and four-field About validation.
- `web/tests/review.test.tsx`, `web/tests/review-ticket.test.tsx` — new profile fixture fields.

**Retain but stop rendering**

- `web/src/features/calculator/components/Progress.tsx` — old bar is superseded by `JourneyProgress`; remove the file only after `rg` proves there are no remaining imports.
- `web/src/features/calculator/components/StickyNav.tsx` — remains available to Review and Result even though category screens move to `CarbonFooter`.

---

### Task 1: Integrate the Data Contract From Main

**Files:**
- Apply existing commit: `da45be8`
- Verify: `apps-script/Code.js`
- Verify: `apps-script/lib/identityColumns.js`
- Verify: `web/src/lib/schema.ts`
- Verify: `web/src/lib/rows.ts`
- Verify: `web/src/features/calculator/state.ts`
- Test: `web/tests/schema.test.ts`
- Test: `web/tests/rows.test.ts`
- Test: `web/tests/apps-script-identity-columns.test.ts`

**Interfaces:**
- Consumes: main commit `da45be8`.
- Produces: `Submission.phoneNumber`, `Submission.organization`, optional `Submission.guestCategory`, 44-column Details rows, and 14-column Summary rows.

- [ ] **Step 1: Confirm the isolated branch is clean**

Run:

```powershell
git branch --show-current
git status --short
```

Expected: branch is `feat/onboarding-ui-redesign` and status is empty.

- [ ] **Step 2: Cherry-pick the completed backend commit**

Run:

```powershell
git cherry-pick da45be8
```

Expected: one new commit is added with no changes to the redesigned Intro assets or layout.

- [ ] **Step 3: Run the contract and migration tests**

Run:

```powershell
npm test -- tests/schema.test.ts tests/rows.test.ts tests/apps-script-identity-columns.test.ts tests/wizard-state.test.ts
```

Working directory: `web`  
Expected: PASS.

- [ ] **Step 4: Inspect the integration boundary**

Run:

```powershell
git show --stat --oneline HEAD
git status --short
```

Expected: only the files from `da45be8` are present in the cherry-picked commit and the worktree is clean.

---

### Task 2: Adapt Draft State for the New UI and Preview Cache

**Files:**
- Modify: `web/src/features/calculator/state.ts`
- Modify: `web/tests/wizard-state.test.ts`

**Interfaces:**
- Consumes: `Submission` with optional `guestCategory` and required-defaulted `phoneNumber`/`organization`.
- Produces: `TravelStep`, `selectedTravelSteps(modes)`, `Draft.airportCache: Record<string, Airport>`, and reducer action `cacheAirport`.

- [ ] **Step 1: Write failing state tests**

Add tests with literal expectations:

```ts
it("initializes the redesigned profile without a guest category", () => {
  const data = initialState("Event").draft.data;
  expect(data).toMatchObject({
    event: "Event",
    name: "",
    email: "",
    phoneNumber: "",
    organization: "",
  });
  expect("guestCategory" in data).toBe(false);
});

it("orders only the selected journey steps", () => {
  expect(selectedTravelSteps({ ground: false, flight: true, hotel: true }))
    .toEqual(["flight", "hotel"]);
});

it("backfills the airport cache when loading an old draft", () => {
  const current = initialState("Event").draft;
  const oldDraft = {
    submissionId: current.submissionId,
    modes: current.modes,
    data: current.data,
  };
  localStorage.setItem("ecc-draft-v1", JSON.stringify(oldDraft));
  const loaded = loadDraft();
  expect(loaded?.airportCache).toEqual({});
});
```

- [ ] **Step 2: Run the tests and verify the expected failures**

Run:

```powershell
npm test -- tests/wizard-state.test.ts --reporter=verbose
```

Expected: FAIL because `guestCategory` is still initialized, `selectedTravelSteps` is absent, and old drafts do not backfill `airportCache`.

- [ ] **Step 3: Implement the minimal state contract**

Use these exact public types and helper:

```ts
import type { Airport } from "@/src/lib/airports";

export type TravelStep = "ground" | "flight" | "hotel";

export interface Draft {
  submissionId: string;
  modes: Modes;
  airportCache: Record<string, Airport>;
  data: Submission;
}

export function selectedTravelSteps(m: Modes): TravelStep[] {
  return (["ground", "flight", "hotel"] as const).filter((step) => m[step]);
}
```

Add the exact reducer action and branch:

```ts
| { type: "cacheAirport"; airport: Airport }

case "cacheAirport":
  return {
    ...state,
    draft: {
      ...state.draft,
      airportCache: {
        ...state.draft.airportCache,
        [action.airport.iata]: action.airport,
      },
    },
  };
```

Set the initial profile to `name`, `email`, `phoneNumber`, and `organization` without `guestCategory`. Add `airportCache: {}` to `initialState()` and prepend the same default when loading older localStorage drafts. Add a reducer test proving `cacheAirport` stores the object under its IATA key. Keep `stepsFor()` and `setModes` data-clearing semantics intact.

- [ ] **Step 4: Run focused and dependent state tests**

Run:

```powershell
npm test -- tests/wizard-state.test.ts tests/schema.test.ts --reporter=verbose
```

Expected: PASS.

- [ ] **Step 5: Commit the state adaptation**

```powershell
git add -- web/src/features/calculator/state.ts web/tests/wizard-state.test.ts
git commit -m "refactor: adapt wizard draft for redesigned profile"
```

---

### Task 3: Build and Validate the Four-Field About Form

**Files:**
- Modify: `web/src/features/calculator/screens/About.tsx`
- Modify: `web/src/features/calculator/components/Field.tsx`
- Modify: `web/src/features/calculator/components/ArrowButton.tsx`
- Create: `web/tests/about.test.tsx`

**Interfaces:**
- Consumes: `{ name, email, phoneNumber, organization }` from `Submission`.
- Produces: `About` with `continueRef?: Ref<HTMLButtonElement>`, `onChange(Partial<Submission>)`, and `onNext()`.

- [ ] **Step 1: Write failing rendering and validation tests**

Cover the public behavior:

```tsx
const value = { name: "", email: "", phoneNumber: "", organization: "" };

it("renders the four redesigned fields and no guest category", () => {
  render(<About value={value} onChange={() => {}} onNext={() => {}} />);
  for (const label of ["Full name", "Email address", "Phone number", "Organization"]) {
    expect(screen.getByLabelText(label)).toBeDefined();
  }
  expect(screen.queryByText("Guest category")).toBeNull();
});

it("requires all four fields and focuses the first invalid field", () => {
  render(<About value={value} onChange={() => {}} onNext={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByText("Enter your full name")).toBeDefined();
  expect(screen.getByText("Enter your phone number")).toBeDefined();
  expect(screen.getByText("Enter your organization")).toBeDefined();
  expect(document.activeElement).toBe(screen.getByLabelText("Full name"));
});
```

Also test one invalid phone and one organization longer than 120 characters.

- [ ] **Step 2: Run the About tests and verify failure**

Run:

```powershell
npm test -- tests/about.test.tsx --reporter=verbose
```

Expected: FAIL because the current component still renders guest-category cards and lacks phone/organization inputs.

- [ ] **Step 3: Implement the new profile form**

Import `phoneNumberSchema` and `organizationSchema` from `schema.ts`. Treat blank phone and organization values as required UI errors before invoking their shared schemas. Use refs keyed by field name and focus the first invalid input in visual order. Render no Back button and pass `continueRef` to the compact Continue button.

The field contract remains:

```ts
interface AboutValue {
  name: string;
  email: string;
  phoneNumber: string;
  organization: string;
}
```

Use this exact component boundary:

```ts
interface Props {
  value: AboutValue;
  onChange: (value: Partial<AboutValue>) => void;
  onNext: () => void;
  continueRef?: Ref<HTMLButtonElement>;
}
```

Use `autoComplete="tel"` and `inputMode="tel"` for phone, and `autoComplete="organization"` for organization. Restyle `Field` with compact label and vertical spacing without changing its ID/error association.

Convert ArrowButton to `forwardRef<HTMLButtonElement, Props>` so `continueRef` reaches its actual button element:

```tsx
export const ArrowButton = forwardRef<HTMLButtonElement, Props>(function ArrowButton(
  { variant = "navy", size = "default", className = "", children, ...rest },
  ref,
) {
  return <button ref={ref} {...rest}>{children}</button>;
});
```

Retain the complete existing class composition and arrow markup inside that returned button; only the ref plumbing changes.

- [ ] **Step 4: Run About and schema tests**

Run:

```powershell
npm test -- tests/about.test.tsx tests/schema.test.ts --reporter=verbose
```

Expected: PASS.

- [ ] **Step 5: Commit the About form**

```powershell
git add -- web/src/features/calculator/screens/About.tsx web/src/features/calculator/components/Field.tsx web/src/features/calculator/components/ArrowButton.tsx web/tests/about.test.tsx
git commit -m "feat: redesign about form with contact fields"
```

---

### Task 4: Implement the Accessible Add Category Modal

**Files:**
- Create: `web/src/features/calculator/components/CategoryModal.tsx`
- Modify: `web/src/features/calculator/screens/Modes.tsx`
- Create: `web/tests/category-modal.test.tsx`

**Interfaces:**
- Consumes: `Modes`, `onSave(modes)`, and `onClose()`.
- Produces: modal behavior where temporary selections commit only on Save.

- [ ] **Step 1: Write failing modal behavior tests**

Test with `value={{ ground: false, flight: true, hotel: false }}`:

```tsx
it("requires at least one saved category", () => {
  const onSave = vi.fn();
  render(<CategoryModal value={{ ground: false, flight: false, hotel: false }} onSave={onSave} onClose={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("alert").textContent).toContain("Select at least one category");
  expect(onSave).not.toHaveBeenCalled();
});

it("discards temporary changes when Escape closes", () => {
  const onClose = vi.fn();
  const onSave = vi.fn();
  render(<CategoryModal value={{ ground: false, flight: true, hotel: false }} onSave={onSave} onClose={onClose} />);
  fireEvent.click(screen.getByLabelText("Land Travel"));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onSave).not.toHaveBeenCalled();
});
```

Add equivalent assertions for X, backdrop, initial checked state, successful Save, dialog name `Add category`, and initial focus on the close button.

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- tests/category-modal.test.tsx --reporter=verbose
```

Expected: FAIL because `CategoryModal` does not exist.

- [ ] **Step 3: Implement modal and Modes adapter**

`CategoryModal` owns `const [pending, setPending] = useState(value)` and never calls `onSave` until validation passes. Use an absolute inset overlay so dimming stays within the portrait frame. The dialog container has `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` pointing to `Add category`.

Render these labels and keys exactly:

```ts
const CATEGORY_OPTIONS = [
  { key: "ground", label: "Land Travel", icon: "/5. Iconography/Map icon Blue.png" },
  { key: "flight", label: "Air Travel", icon: "/5. Iconography/Business Travel – Flights_Blue.png" },
  { key: "hotel", label: "Hotel Stays", icon: "/5. Iconography/Accomodation_Blue.png" },
] as const;
```

Attach one document keydown listener while mounted, focus the close button on mount, stop dialog-panel clicks from reaching the backdrop, and mark the validation message `role="alert"`.

Make `Modes` a thin wrapper accepting `{ value, onSave, onClose }` and rendering only `CategoryModal`.

- [ ] **Step 4: Run modal tests**

Run:

```powershell
npm test -- tests/category-modal.test.tsx --reporter=verbose
```

Expected: PASS.

- [ ] **Step 5: Commit the modal**

```powershell
git add -- web/src/features/calculator/components/CategoryModal.tsx web/src/features/calculator/screens/Modes.tsx web/tests/category-modal.test.tsx
git commit -m "feat: present category selection as a modal"
```

---

### Task 5: Build Selected-Only Journey Navigation

**Files:**
- Create: `web/src/features/calculator/components/JourneyProgress.tsx`
- Create: `web/tests/journey-progress.test.tsx`
- Later remove: `web/src/features/calculator/components/Progress.tsx`

**Interfaces:**
- Consumes: `modes: Modes`, `active: TravelStep`, `visited: ReadonlySet<Step>`, and `onNavigate(step: JourneyNavStep)`.
- Produces: About plus selected categories in fixed order; only visited items are buttons.

- [ ] **Step 1: Write failing selected-step and gating tests**

```tsx
it("shows About and only the selected travel categories", () => {
  render(<JourneyProgress
    modes={{ ground: false, flight: true, hotel: true }}
    active="flight"
    visited={new Set(["about", "flight"])}
    onNavigate={() => {}}
  />);
  expect(screen.getByText("About You")).toBeDefined();
  expect(screen.queryByText("Ground Trips")).toBeNull();
  expect(screen.getByText("Flight")).toBeDefined();
  expect(screen.getByText("Hotel Stays")).toBeDefined();
});

it("allows visited steps and blocks future steps", () => {
  const onNavigate = vi.fn();
  render(<JourneyProgress
    modes={{ ground: true, flight: true, hotel: false }}
    active="flight"
    visited={new Set(["about", "ground", "flight"])}
    onNavigate={onNavigate}
  />);
  fireEvent.click(screen.getByRole("button", { name: "Ground Trips" }));
  expect(onNavigate).toHaveBeenCalledWith("ground");
});
```

Add a case where Hotel is visible but disabled because it is not in `visited`, and assert `aria-current="step"` on the active item.

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- tests/journey-progress.test.tsx --reporter=verbose
```

Expected: FAIL because the component does not exist.

- [ ] **Step 3: Implement the icon navigation**

Use this public type and props contract:

```ts
export type JourneyNavStep = "about" | TravelStep;

interface Props {
  modes: Modes;
  active: TravelStep;
  visited: ReadonlySet<Step>;
  onNavigate: (step: JourneyNavStep) => void;
}
```

Use `selectedTravelSteps()` from Task 2 and a descriptor table for labels/icons. About is always first. Render visited inactive items as buttons, future items as disabled buttons, and the active item with `aria-current="step"`. Include a text/screen-reader completed state in addition to the green check badge.

- [ ] **Step 4: Run navigation tests**

Run:

```powershell
npm test -- tests/journey-progress.test.tsx tests/wizard-state.test.ts --reporter=verbose
```

Expected: PASS.

- [ ] **Step 5: Commit the navigation component**

```powershell
git add -- web/src/features/calculator/components/JourneyProgress.tsx web/tests/journey-progress.test.tsx
git commit -m "feat: add dynamic journey progress navigation"
```

---

### Task 6: Add Deterministic Client Footprint Preview and Footer

**Files:**
- Create: `web/src/lib/preview.ts`
- Create: `web/src/features/calculator/components/CarbonFooter.tsx`
- Modify: `web/src/features/calculator/components/AirportSelect.tsx`
- Create: `web/tests/preview.test.ts`
- Modify: `web/tests/airport-select.test.tsx`

**Interfaces:**
- Consumes: `Submission`, `RateCard`, and `Draft.airportCache`.
- Produces: `previewSubmissionKg(input, rateCard, airportCache): Result` and `AirportSelect.onChange(iata, airport?)`.

- [ ] **Step 1: Write failing preview parity tests**

Build a submission containing ground, flight, and hotel plus an airport cache keyed by IATA. Compare preview output against the existing server computation:

```ts
const expected = roundedKg(computeSubmission(input, rc, Object.values(airportCache)));
expect(previewSubmissionKg(input, rc, airportCache)).toEqual(expected);
```

Add a case with a flight whose destination is absent from the cache. Its flight preview must be zero while resolvable ground and hotel values remain included; the final server submission remains authoritative.

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- tests/preview.test.ts --reporter=verbose
```

Expected: FAIL because `previewSubmissionKg` does not exist.

- [ ] **Step 3: Implement preview filtering with existing calculation functions**

Filter only unresolved flights before calling the existing calculator:

```ts
export function previewSubmissionKg(
  input: Submission,
  rateCard: RateCard,
  airportCache: Record<string, Airport>,
): Result {
  const flights = input.flights.filter((flight) =>
    [flight.from, flight.via, flight.to]
      .filter((iata): iata is string => Boolean(iata))
      .every((iata) => Boolean(airportCache[iata])),
  );
  const computed = computeSubmission({ ...input, flights }, rateCard, Object.values(airportCache));
  return roundedKg(computed);
}
```

This reuses `computeSubmission`, `roundedKg`, and the established emission formulas; it does not introduce alternative arithmetic.

- [ ] **Step 4: Make AirportSelect report the selected airport**

Change its callback to:

```ts
interface Props {
  label: string;
  value: string;
  onChange: (iata: string, airport?: Airport) => void;
  pinCgk?: boolean;
  error?: string;
}
```

Selecting a search result calls `onChange(a.iata, a)`. Clearing calls `onChange("")`. Add a test asserting the full Airport object is returned.

- [ ] **Step 5: Implement CarbonFooter**

Use this public contract:

```ts
interface CarbonFooterProps {
  totalKg: number;
  onNext: () => void;
  disabled?: boolean;
}
```

Format to at most one decimal, render `Your Carbon Footprint`, use accessible text `Continue`, and retain the circular arrow treatment from `ArrowButton`.

- [ ] **Step 6: Run preview and airport tests**

Run:

```powershell
npm test -- tests/preview.test.ts tests/airport-select.test.tsx --reporter=verbose
```

Expected: PASS.

- [ ] **Step 7: Commit preview infrastructure**

```powershell
git add -- web/src/lib/preview.ts web/src/features/calculator/components/CarbonFooter.tsx web/src/features/calculator/components/AirportSelect.tsx web/tests/preview.test.ts web/tests/airport-select.test.tsx
git commit -m "feat: add live carbon footprint footer"
```

---

### Task 7: Compose the Shared Shell and Modal Wizard Flow

**Files:**
- Create: `web/src/features/calculator/components/AppHeader.tsx`
- Modify: `web/src/features/calculator/Wizard.tsx`
- Modify: `web/tests/wizard-focus.test.tsx`
- Create: `web/tests/wizard-profile-flow.test.tsx`
- Modify: `web/tests/wizard-layout.test.tsx`

**Interfaces:**
- Consumes: `AppHeader`, `About`, `Modes`, `JourneyProgress`, `previewSubmissionKg`, and existing reducer actions.
- Produces: visited-step gating, resume behavior, modal-over-About composition, and `previewTotal(patch)` for category screens.

- [ ] **Step 1: Read the project-local Next.js documentation**

Run from `web`:

```powershell
Get-Content -Raw 'node_modules/next/dist/docs/01-app/01-getting-started/12-images.md'
Get-Content -Raw 'node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md'
Get-Content -Raw 'node_modules/next/dist/docs/01-app/01-getting-started/11-css.md'
```

Expected: confirm current `next/image` sizing and App Router CSS guidance before editing.

- [ ] **Step 2: Write the failing integrated flow test**

Exercise real Wizard behavior:

```tsx
it("opens categories as a modal and renders only saved categories", () => {
  render(<Wizard rateCard={rateCard} event="Test Event" />);
  fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Budi" } });
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "budi@example.com" } });
  fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+62 812 3456" } });
  fireEvent.change(screen.getByLabelText("Organization"), { target: { value: "CarbonEthics" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("dialog", { name: "Add category" })).toBeDefined();
  fireEvent.click(screen.getByLabelText("Air Travel"));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("heading", { name: "Flights" })).toBeDefined();
  expect(screen.getByText("About You")).toBeDefined();
  expect(screen.queryByText("Ground Trips")).toBeNull();
  expect(screen.queryByText("Hotel Stays")).toBeNull();
});
```

Add cases for modal close returning focus, future-step disabling, visited navigation, category deselection clearing data, and resume to the previous selected category.

- [ ] **Step 3: Run the integrated test and verify failure**

Run:

```powershell
npm test -- tests/wizard-profile-flow.test.tsx tests/wizard-focus.test.tsx tests/wizard-layout.test.tsx --reporter=verbose
```

Expected: FAIL because Wizard still renders the old full-page modes screen and old shell.

- [ ] **Step 4: Implement AppHeader and post-opening shell**

`AppHeader` renders `Logo_Horizontal_White.png` in a navy header. In Wizard, keep the already approved Intro shell unchanged. For all later steps, use the same centered 430px portrait frame, navy header, relative white content area, and rounded content top edge.

- [ ] **Step 5: Implement modal composition and navigation state**

Maintain these UI-only values in Wizard:

```ts
const [visited, setVisited] = useState<Set<Step>>(() => new Set(["intro"]));
const resumeStepRef = useRef<TravelStep | null>(null);
const continueRef = useRef<HTMLButtonElement>(null);
```

When `step === "modes"`, render the About screen beneath an inert, aria-hidden layer and place Modes above it. Save queues `setModes` then navigates to the saved resume step when still selected, otherwise to the first selected step. Close returns to About without changing modes and restores focus to `continueRef`.

On each successful step transition, add the new step to `visited`. JourneyProgress receives `visited` and can only dispatch `goto` for visited steps. Clicking About from a category stores that category in `resumeStepRef` before navigation.

Preserve Review editing: editing About from Review opens the modal and returns to Review after Save; editing a travel category still returns to Review after its footer action.

- [ ] **Step 6: Add the preview callback**

Wizard exposes a closure to category screens:

```ts
const previewTotal = (patch: Partial<Pick<Submission, "ground" | "flights" | "hotels">>) =>
  previewSubmissionKg({ ...draft.data, ...patch }, rateCard, draft.airportCache).totalKg;
```

Airport selections dispatch the Task 2 `cacheAirport` action, which updates only `Draft.airportCache`, never the submission payload.

- [ ] **Step 7: Run integrated tests**

Run:

```powershell
npm test -- tests/wizard-profile-flow.test.tsx tests/wizard-focus.test.tsx tests/wizard-layout.test.tsx tests/wizard-state.test.ts --reporter=verbose
```

Expected: PASS.

- [ ] **Step 8: Commit the shared wizard flow**

```powershell
git add -- web/src/features/calculator/components/AppHeader.tsx web/src/features/calculator/Wizard.tsx web/src/features/calculator/state.ts web/tests/wizard-profile-flow.test.tsx web/tests/wizard-focus.test.tsx web/tests/wizard-layout.test.tsx web/tests/wizard-state.test.ts
git commit -m "feat: add modal category wizard flow"
```

---

### Task 8: Redesign Land Travel Without Changing Its Behavior

**Files:**
- Modify: `web/src/features/calculator/screens/Ground.tsx`
- Modify: `web/src/features/calculator/components/ChipGroup.tsx`
- Modify: `web/src/features/calculator/components/PlaceField.tsx`
- Modify: `web/tests/screens.test.tsx`
- Preserve: `web/tests/ground-distance-race.test.tsx`
- Preserve: `web/tests/place-field.test.tsx`

**Interfaces:**
- Consumes: existing `RateCard`, `GroundTrip[]`, `previewTotal({ ground })`, and `CarbonFooter`.
- Produces: compact Land Travel presentation with unchanged validation and distance behavior.

- [ ] **Step 1: Add failing presentation tests**

Assert observable labels and actions:

```tsx
expect(screen.getByRole("heading", { name: "Land Travel" })).toBeDefined();
expect(screen.getByText("Add each trips you made by roads")).toBeDefined();
expect(screen.getByRole("button", { name: /Add another trip/ })).toBeDefined();
expect(screen.getByText("Your Carbon Footprint")).toBeDefined();
```

Add a completed-place fixture and assert the selected row exposes its Change action. Keep all current mode, fuel, manual-distance, and pending-distance expectations.

- [ ] **Step 2: Run Ground tests and verify presentation failure**

Run:

```powershell
npm test -- tests/screens.test.tsx tests/ground-distance-race.test.tsx tests/place-field.test.tsx --reporter=verbose
```

Expected: new presentation assertions FAIL while existing behavioral tests remain green.

- [ ] **Step 3: Apply the compact visual composition**

Change the heading to `Land Travel`, use the approved subtitle exactly, move `+ Add another trip` beside the intro copy, restyle each trip card, shrink ChipGroup pills, and use pale-blue selected PlaceField rows. Keep `samePlace`, pending request tracking, `toTrip`, validation messages, rate-card lookups, and distance fetch logic unchanged.

Replace the category StickyNav with:

```tsx
<CarbonFooter totalKg={previewTotal({ ground: validTrips })} onNext={next} />
```

Define `validTrips` without changing `toTrip` semantics:

```ts
const validTrips = trips.map(toTrip).filter((trip): trip is Trip => trip !== null);
```

The footer action calls the same existing `next()` function so invalid trips still cannot advance.

- [ ] **Step 4: Run all Ground and place tests**

Run:

```powershell
npm test -- tests/screens.test.tsx tests/ground-distance-race.test.tsx tests/place-field.test.tsx --reporter=verbose
```

Expected: PASS.

- [ ] **Step 5: Commit the Land Travel redesign**

```powershell
git add -- web/src/features/calculator/screens/Ground.tsx web/src/features/calculator/components/ChipGroup.tsx web/src/features/calculator/components/PlaceField.tsx web/tests/screens.test.tsx
git commit -m "feat: redesign land travel form"
```

---

### Task 9: Connect Flight, Hotel, Review, and Shared Footer

**Files:**
- Modify: `web/src/features/calculator/screens/Flight.tsx`
- Modify: `web/src/features/calculator/screens/Hotel.tsx`
- Modify: `web/src/features/calculator/screens/Review.tsx`
- Modify: `web/tests/screens.test.tsx`
- Modify: `web/tests/review.test.tsx`
- Modify: `web/tests/review-ticket.test.tsx`

**Interfaces:**
- Consumes: `CarbonFooter`, `previewTotal`, `AirportSelect.onChange(iata, airport?)`, and new Submission profile fields.
- Produces: shared journey footer on all category screens and correct review identity data.

- [ ] **Step 1: Write failing integration tests**

Add tests proving:

```tsx
expect(screen.getByText("Your Carbon Footprint")).toBeDefined();
expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
```

for Flight and Hotel. Update Review expectations so its About section contains name, email, phone number, and organization, and does not render Participant/VIP.

- [ ] **Step 2: Run screen and review tests to verify failure**

Run:

```powershell
npm test -- tests/screens.test.tsx tests/review.test.tsx tests/review-ticket.test.tsx --reporter=verbose
```

Expected: FAIL on old StickyNav and guest-category output.

- [ ] **Step 3: Wire Flight preview and airport cache**

When AirportSelect provides an Airport object, call Wizard's cache callback before updating the local IATA value. Build valid preview flights from completed local rows and pass them to `previewTotal({ flights })`. Replace Flight's StickyNav with CarbonFooter while preserving its existing `next()` validation and serialization.

- [ ] **Step 4: Wire Hotel preview and footer**

Build valid hotel preview items from complete local rows and pass `previewTotal({ hotels })` to CarbonFooter. Preserve integer/range validation and the existing `LIMITS` source of truth.

- [ ] **Step 5: Update Review identity lines**

Render:

```ts
[d.name, d.email, d.phoneNumber, d.organization]
```

Do not fall back to `guestCategory` in the redesigned branch.

- [ ] **Step 6: Run affected tests**

Run:

```powershell
npm test -- tests/screens.test.tsx tests/airport-select.test.tsx tests/review.test.tsx tests/review-ticket.test.tsx --reporter=verbose
```

Expected: PASS.

- [ ] **Step 7: Commit the remaining screen integration**

```powershell
git add -- web/src/features/calculator/screens/Flight.tsx web/src/features/calculator/screens/Hotel.tsx web/src/features/calculator/screens/Review.tsx web/tests/screens.test.tsx web/tests/review.test.tsx web/tests/review-ticket.test.tsx
git commit -m "feat: connect shared journey footer and profile review"
```

---

### Task 10: Remove the Old Progress UI and Verify the Complete Redesign

**Files:**
- Delete after reference scan: `web/src/features/calculator/components/Progress.tsx`
- Modify if visual inspection requires: only files introduced or changed in Tasks 2-9.

**Interfaces:**
- Consumes: the complete redesigned flow.
- Produces: a clean branch with no old progress import and fresh automated/browser verification evidence.

- [ ] **Step 1: Prove the old Progress component is unused**

Run:

```powershell
rg -n "components/Progress|<Progress" web/src web/tests
```

Expected: no matches. Then delete only `web/src/features/calculator/components/Progress.tsx` with `apply_patch`.

- [ ] **Step 2: Commit removal of the unused progress bar**

```powershell
git add -- web/src/features/calculator/components/Progress.tsx
git commit -m "chore: remove legacy progress bar"
```

- [ ] **Step 3: Run the full automated verification suite**

Run from `web`:

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

Expected: all commands exit 0. Existing lint warnings may be reported, but no new lint errors or warnings are accepted.

- [ ] **Step 4: Inspect the flow in a browser at mobile size**

Use a 390x844 viewport and verify:

- Opening fills the viewport.
- About fields and sticky Continue fit without horizontal overflow.
- Modal remains within the portrait frame and traps interaction.
- Selecting Air only shows About You and Flight.
- Selecting Land plus Hotel shows About You, Ground Trips, and Hotel Stays.
- Land Travel cards, chips, From/To rows, and footer match the reference hierarchy.

- [ ] **Step 5: Inspect the flow in a browser at desktop size**

Use a 1440x900 viewport and verify:

- The app is centered at no more than 430px.
- The outer canvas is plain white with no blue outline or rounded screen border.
- Modal dimming stops at the app frame.
- Header, content scroll, and sticky footer remain contained in the portrait frame.

- [ ] **Step 6: Check scope, whitespace, and clean status**

Run:

```powershell
git diff --check
git status --short
git diff --stat c6f374a..HEAD
```

Expected: no whitespace errors, no unrelated files, and an empty `git status --short`. If visual inspection requires a correction, return to the task that owns that file, write or update its failing regression test, apply the minimal fix, rerun that task's verification command, and commit only its explicit paths before repeating this step.
