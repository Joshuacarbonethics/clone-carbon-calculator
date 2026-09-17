# CarbonEthics Carbon Calculator Design System

## Product

A portrait-first calculator for event attendees to record ground travel, flights, and hotel stays. Desktop retains a centered 430px mobile canvas. The flow prioritizes clarity, compact forms, and fast completion.

## Brand and visual language

- Use Public Sans only.
- Primary navy: `#0A3E6D`; all main actions and active indicators use navy.
- Main text: `#2A2728`; labels: `#564E50`; muted copy: `#949494`.
- Frost backgrounds: `#f3fbfd`, `#e9f6fe`, `#EAF6FD`, `#D9F1F8`.
- Completion uses turquoise `#51B9A6`/`#5EB7A9`.
- Borders use `#E0E0E0`; validation uses coral `#825050` and `#BC787A`.
- Cards use white backgrounds, subtle 1px borders, and 10–16px radii. Avoid shadows unless required for a modal.

## Layout

- Viewport shell: full height, white canvas, maximum width 430px, centered on desktop.
- Header: 98px navy region with actual CarbonEthics horizontal white logo.
- Content starts in an 18px rounded white sheet overlapping the header.
- Journey navigation is horizontal, icon-led, and compact.
- Travel screens use 12px horizontal padding.
- Sticky carbon footer remains at the bottom of the scrollable portrait canvas.

## Travel screen header pattern

- Put the title and short supporting text on the left.
- Put `+ Add another …` at the right edge of the same header region.
- Add action is a compact text button: navy, about 10px, medium weight, no filled background, no border, and no dashed container.
- Keep the add action visible above the first item card; never duplicate it at the bottom.
- Disabled add state reduces opacity while retaining placement.

## Controls

- Inputs are 46px high with rounded 12px borders.
- Selected location and airport values use frost backgrounds with underlined navy Change actions.
- Radio choices are compact pill chips with navy/frost selected state.
- Footer Continue action is a full-width navy bar with footprint total and white circular arrow.

## Responsive behavior

- Maintain the portrait mobile composition at every viewport.
- On desktop, center the 430px canvas; do not expand forms into a wide desktop layout.
