# Page dependency trees

## `/` — Carbon calculator wizard

Entry: `web/app/page.tsx`

Dependencies:
- `web/app/layout.tsx`
- `web/app/globals.css`
- `web/src/features/calculator/Wizard.tsx`
  - `web/src/features/calculator/state.ts`
  - `web/src/features/calculator/components/AppHeader.tsx`
  - `web/src/features/calculator/components/JourneyProgress.tsx`
  - `web/src/features/calculator/screens/Intro.tsx`
  - `web/src/features/calculator/screens/About.tsx`
  - `web/src/features/calculator/screens/Modes.tsx`
  - `web/src/features/calculator/screens/Ground.tsx`
    - `web/src/features/calculator/components/CarbonFooter.tsx`
    - `web/src/features/calculator/components/ChipGroup.tsx`
    - `web/src/features/calculator/components/PlaceField.tsx`
    - `web/src/features/calculator/components/itemLimits.ts`
    - `web/src/features/calculator/components/useAutoSaveValidItems.ts`
  - `web/src/features/calculator/screens/Flight.tsx`
    - `web/src/features/calculator/components/AirportSelect.tsx`
    - `web/src/features/calculator/components/CarbonFooter.tsx`
    - `web/src/features/calculator/components/ChipGroup.tsx`
    - `web/src/features/calculator/components/itemLimits.ts`
    - `web/src/features/calculator/components/useAutoSaveValidItems.ts`
  - `web/src/features/calculator/screens/Hotel.tsx`
    - `web/src/features/calculator/components/CarbonFooter.tsx`
    - `web/src/features/calculator/components/ChipGroup.tsx`
    - `web/src/features/calculator/components/Field.tsx`
    - `web/src/features/calculator/components/itemLimits.ts`
    - `web/src/features/calculator/components/useAutoSaveValidItems.ts`
  - `web/src/features/calculator/screens/Review.tsx`
  - `web/src/features/calculator/screens/Result.tsx`
  - `web/src/lib/preview.ts`
  - `web/src/lib/ratecard.ts`
  - `web/src/lib/schema.ts`

The target for the current task is the travel-category section header shared visually by Ground, Flight, and Hotel.
