# Routes

## `/`
- Entry: `web/app/page.tsx`
- Layout: `web/app/layout.tsx`
- UI root: `web/src/features/calculator/Wizard.tsx`
- Purpose: responsive portrait-first CarbonEthics event travel carbon calculator.

## API routes
- `/api/airports` — `web/app/api/airports/route.ts`
- `/api/distance` — `web/app/api/distance/route.ts`
- `/api/geocode` — `web/app/api/geocode/route.ts`
- `/api/revalidate` — `web/app/api/revalidate/route.ts`
- `/api/submit` — `web/app/api/submit/route.ts`
- `/api/verify-turnstile` — `web/app/api/verify-turnstile/route.ts`

## Page entry source

```tsx
import { Wizard } from "@/src/features/calculator/Wizard";
import { getRateCard } from "@/src/lib/ratecard-cache";

export default async function Page({ searchParams }: { searchParams: Promise<{ event?: string | string[] }> }) {
  const { event } = await searchParams;
  const eventParam = Array.isArray(event) ? event[0] : event;
  const rateCard = await getRateCard();
  return <Wizard rateCard={rateCard} event={(eventParam ?? "").slice(0, 60)} />;
}
```
