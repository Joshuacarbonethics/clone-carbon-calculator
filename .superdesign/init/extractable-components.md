# Extractable components

## AppHeader
- Source: `web/src/features/calculator/components/AppHeader.tsx`
- Category: layout
- Description: CarbonEthics navy header with the horizontal white logo and calculator label.
- Extractable props: none
- Hardcoded: logo, product label, colors, spacing.

## JourneyProgress
- Source: `web/src/features/calculator/components/JourneyProgress.tsx`
- Category: layout
- Description: selected travel-category navigation with icons, active underline, and completion badges.
- Extractable props: active, completed, modes
- Hardcoded: category labels, icon files, styling.

## CarbonFooter
- Source: `web/src/features/calculator/components/CarbonFooter.tsx`
- Category: layout
- Description: sticky full-width footprint summary and Continue action.
- Extractable props: totalKg, disabled
- Hardcoded: action label, colors, arrow icon.

## ChipGroup
- Source: `web/src/features/calculator/components/ChipGroup.tsx`
- Category: basic
- Description: selectable pill-style radio options.
- Extractable props: legend, options, value, error
- Hardcoded: chip shape and selected styling.

## Field
- Source: `web/src/features/calculator/components/Field.tsx`
- Category: basic
- Description: accessible label, hint, control slot, and validation message wrapper.
- Extractable props: label, hint, error
- Hardcoded: error icon and typography.
