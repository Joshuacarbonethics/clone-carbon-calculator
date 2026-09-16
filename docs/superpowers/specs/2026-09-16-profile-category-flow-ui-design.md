# Profile and Category Flow UI Redesign

Date: 2026-09-16  
Branch: `feat/onboarding-ui-redesign`

## Objective

Redesign the first form stages after the opening screen to match the supplied mobile mockups while preserving the existing travel data and carbon-calculation behavior.

The target flow is:

```text
Opening -> About You -> Add Category modal -> selected travel categories -> Review -> Result
```

The application remains mobile-first. On desktop, the calculator stays in a centered portrait frame with a maximum width of 430px on a plain white viewport. The desktop viewport itself has no decorative blue outline or rounded border.

## Scope

This phase includes:

- The shared post-opening portrait shell and navy logo header.
- The About You form.
- The category-selection modal.
- Dynamic category navigation.
- The Land Travel screen visual redesign.
- Shared visual primitives needed by later Flight and Hotel screens.
- Integration of the phone and organization data contract from main commit `da45be8`.

Flight and Hotel keep their existing form contents and calculation behavior in this phase. They receive the shared shell and dynamic navigation, but their detailed form layouts will be redesigned when dedicated references are supplied.

This phase does not change emission factors, distance calculation, Apps Script formulas, submission retry behavior, geocoding, or the underlying carbon calculation rules.

## Chosen Architecture

The existing `modes` wizard step remains in the state machine but is rendered as the Add Category modal instead of a separate full-page screen.

This approach is preferred because it preserves the established draft structure, category flags, category ordering, and reducer transitions. Category selection remains independent from the About component rather than mixing profile and travel-mode responsibilities.

The implementation will first bring commit `da45be8` from `main` into the UI feature branch. Main remains the branch for the old presentation; all redesign work remains on `feat/onboarding-ui-redesign`.

## Data Contract

The redesigned About You form contains four required fields:

1. Full name
2. Email address
3. Phone number
4. Organization

Organization is a free-text input, not a select menu. Values are trimmed and follow the backend limit of 120 characters.

Phone validation uses the shared backend contract: trimmed, 6-30 characters, and permissive of international-format characters such as `+`, spaces, parentheses, and hyphens.

`guestCategory` is not shown or populated by the new UI. Backend and sheet compatibility for legacy submissions remains intact, and historical guest-category values are never converted into organizations.

## Wizard Flow

### Opening to About You

The existing Start Calculate action advances to About You. About You has no Back button; its sticky footer only contains Continue.

Continue validates all four fields. Invalid fields display their own messages and the first invalid field receives focus. A valid form advances to the existing `modes` step, presented as a modal over the dimmed About screen.

### Add Category Modal

The modal contains three checkbox cards in fixed order:

1. Land Travel (`ground`)
2. Air Travel (`flight`)
3. Hotel Stays (`hotel`)

Selections are edited in temporary modal state. They do not alter the saved draft until Save is pressed.

- Save with no selected category displays `Select at least one category` and stays open.
- Save commits the selection and opens the first selected category in the fixed order above.
- Closing through X, Escape, or the backdrop discards temporary changes and returns to About You.
- Reopening the modal starts with the currently saved selections.
- Saving after deselecting a category clears the stored travel items for that category so hidden emissions cannot remain in the total.

The modal is contained by the portrait application frame. On desktop, the white area outside the frame is not dimmed.

### Resume Behavior

When a user navigates back to About You from an already visited category, the wizard remembers the previous category. After the user saves the modal:

- It returns to the previous category if that category is still selected.
- If that category was deselected, it opens the earliest remaining selected category.

This resume target is runtime navigation state and does not need to be persisted separately in localStorage. Existing draft persistence remains responsible for form data and category choices.

## Dynamic Category Navigation

The category navigation appears on travel-category screens, not on Opening, About You, the modal, or Result.

It always includes About You plus only the selected travel categories. Examples:

- Air Travel only: About You, Flight
- Land Travel and Hotel Stays: About You, Ground Trips, Hotel Stays
- All categories: About You, Ground Trips, Flight, Hotel Stays

Each item contains an icon, label, status treatment, and active underline.

- The active step has the navy underline.
- A completed step has the supplied green check treatment.
- A step that has already been opened is clickable.
- A selected step that has not yet been opened is visible but not clickable.
- About You is clickable after the modal has been saved.

Visited-step tracking is kept separate from the submitted data. Navigating between visited steps does not clear or recalculate unrelated form values.

## Visual System

### Application Shell

- Mobile fills the dynamic viewport.
- Desktop uses a centered portrait frame capped at 430px.
- The surrounding desktop canvas is plain white, without an outline or outer rounded rectangle.
- Post-opening pages use a navy logo header and a white content surface with rounded top corners.
- Scroll is limited to the content area so the header and bottom action remain stable.

### About You

- Compact typography and spacing follow the supplied screenshot.
- Inputs use a white background, subtle gray border, small radius, and clear focus/error treatment.
- Organization is rendered with the same text-input treatment as the other fields and has no dropdown arrow.
- The bottom action contains only the compact Continue button.

### Category Modal

- The application behind the modal is dimmed and non-interactive.
- The modal has a navy title bar, white rounded body, close button, three compact checkbox cards, inline validation message, and a Save button.
- The supplied iconography is reused; no replacement illustrations are generated.

### Land Travel

The existing trip state, distance behavior, pending-request protection, and emissions logic remain unchanged. Only presentation and composition change:

- Page title: Land Travel
- Subtitle: Add each trips you made by roads
- Inline Add another trip action
- Compact trip card with Trip number and Remove action
- Small vehicle and fuel choice chips
- Pale-blue From and To rows with Change actions
- Bottom Carbon Footprint bar with current kg CO2e value and forward arrow

The progress label remains `Ground Trips` to match the reference, while the page title is `Land Travel`.

### Shared Carbon Footer

Travel category screens use a shared bottom footer containing:

- `Your Carbon Footprint`
- The current draft total in kg CO2e
- A circular forward arrow that performs the existing Continue behavior

The total is derived from the existing calculation functions and current draft data. No emission formula or factor is changed by this redesign.

## Component Boundaries

The implementation should keep responsibilities narrow:

- `Wizard`: state transitions, resume target, visited steps, and screen composition.
- `AppHeader`: shared navy logo header.
- `CategoryModal`: temporary category selection, modal validation, close/save behavior, and focus handling.
- `JourneyProgress`: dynamic selected-category navigation and visited-step gating.
- `CarbonFooter`: current total presentation and category Continue action.
- `About`: four profile fields and client validation.
- `Ground`: existing trip behavior with the new visual composition.

Existing generic inputs and chip components may be restyled or extended when that reduces duplication, but unrelated screens must not be refactored solely for cleanup.

## Accessibility and Error Handling

- The category selector uses dialog semantics with an accessible title and `aria-modal` behavior.
- Focus moves into the modal when it opens and returns to About You's Continue button when it closes.
- Escape and backdrop close discard temporary selections.
- Background controls are unavailable to keyboard and assistive technology while the modal is open.
- Validation errors are associated with their controls.
- The first invalid About field receives focus.
- Category-navigation buttons expose active, completed, and disabled states without relying only on color.
- Removing a category only clears its data after a successful Save, never when a temporary checkbox is toggled.

## Testing Strategy

Implementation follows test-driven development. Tests cover observable behavior rather than component internals:

- About renders the four fields and no guest-category choices.
- All four About fields are required in the new UI.
- Valid About data opens the category modal.
- X, Escape, and backdrop discard temporary changes.
- Save requires at least one category.
- Save commits selected categories in Ground, Flight, Hotel order.
- Only selected categories appear in navigation.
- Visited categories can be opened and future categories cannot.
- Resume returns to the prior category when still selected.
- Deselecting a category clears only that category's travel data after Save.
- The Carbon Footer uses existing calculation results and preserves current Continue behavior.
- Existing ground distance, race-condition, and calculation tests remain green.
- Full unit tests, typecheck, lint, and production build are run before completion.
- Mobile and desktop browser screenshots are inspected for layout fidelity, overflow, modal containment, and sticky footer behavior.

## Acceptance Criteria

- The three supplied screenshots can be followed in sequence without encountering the old full-page modes selector.
- About You contains four free-text/contact fields and no Participant/VIP control.
- At least one travel category is required.
- Category navigation contains only About You and saved category selections.
- Only previously opened navigation items are interactive.
- The Land Travel presentation matches the supplied compact mobile layout without changing its calculations.
- Desktop retains the centered mobile presentation with no decorative viewport border.
- Main continues to represent the pre-redesign UI, while this work remains isolated on the feature branch.
