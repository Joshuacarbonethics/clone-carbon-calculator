# Travel Forms and Review UI Specification

## Goal

Bring Flight, Hotel, and Review into the compact portrait-first visual system already used by Ground while preserving all calculator behavior.

## Flight

- Use the Ground screen's compact title, subtitle, top-right add action, bordered item card, compact Remove action, chip controls, and sticky carbon footer.
- Rename the heading to `Air Travel`.
- The add action reads `+ Add another flight` and sits at the top-right of the screen header.
- A selected airport is rendered as `City (IATA)`, for example `Makassar (UPG)`, inside a full-width select-like control with a downward chevron. The whole control reopens the searchable airport picker.
- The empty airport picker still opens suggestions on focus, remains searchable, and pins Jakarta (CGK) first for the `To` field.
- Keep IATA codes as the persisted payload values and keep full airport objects only in `draft.airportCache`.
- Show the computed route distance in kilometres each way when enough cached airport coordinates are available. For a stopped route, sum both legs.

## Hotel

- Use the same compact header, top-right add action, item card, Remove action, labels, inputs, chips, and footer rhythm as Ground.
- Preserve the current hotel validation and calculation behavior.

## Review

- Use a compact `Review` heading with `+ Add new` as an underlined navy text action at the top-right.
- `+ Add new` opens the existing category modal.
- Each selected section has an underlined navy pencil-icon `Edit` action.
- The About card shows labeled rows for Name, Email, Phone number, and Organization.
- Travel cards show an item badge and labeled/value rows separated by subtle dividers.
- Flight rows use From, To, Journey, optional Connecting airport, and Cabin class.
- Preserve submission, Turnstile, error, honeypot, and sticky navigation behavior.

## Navigation

- Editing any Review section opens that section.
- Continuing after editing returns directly to Review.
- Adding categories from Review opens the existing category modal; saving preserves existing category/data semantics and proceeds to the appropriate newly selected or incomplete travel category.
- About You remains absent from travel-category tabs.

## Constraints

- Keep the 430px portrait canvas centered on desktop with no decorative outer blue border.
- Use Public Sans and existing CarbonEthics tokens/assets only.
- Do not change API payloads, carbon calculations, autosave, completion badges, rate limits, or Turnstile security behavior.

