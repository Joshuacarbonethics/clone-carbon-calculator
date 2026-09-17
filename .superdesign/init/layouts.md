# Shared layouts

## `web/app/layout.tsx`

Root document and Public Sans configuration.

```tsx
import type { Metadata } from "next";
import { Public_Sans } from "next/font/google";
import "./globals.css";

const publicSans = Public_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-public-sans",
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Event Carbon Calculator | CarbonEthics",
  description: "Estimate the carbon footprint of your trip to this event.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={publicSans.variable} data-color-scheme="light">
      <body className="font-sans antialiased bg-frost-25 text-ink">{children}</body>
    </html>
  );
}
```

## Calculator shell in `web/src/features/calculator/Wizard.tsx`

The wizard renders a portrait-first shell centered on desktop. This is the complete shared shell JSX used by all calculator screens.

```tsx
return (
  <main className="flex h-dvh w-full flex-col bg-white">
    <div className="flex min-h-0 flex-1 justify-center overflow-hidden bg-white">
      <div
        ref={frameRef}
        className="relative flex h-full w-full max-w-[430px] flex-col overflow-hidden bg-white md:border-x md:border-line"
      >
        {step === "intro" ? (
          <Intro event={event} onStart={next} />
        ) : (
          <>
            <div
              aria-hidden={step === "modes" ? true : undefined}
              inert={step === "modes" ? true : undefined}
              className="flex min-h-0 flex-1 flex-col"
            >
              <AppHeader />
              <div className="-mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[18px] bg-white">
                {showJourneyProgress ? (
                  <>
                    <JourneyProgress
                      modes={draft.modes}
                      active={step}
                      completed={completedTravelSteps}
                      onNavigate={navigateJourney}
                    />
                    <section ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pt-4">
                      {selectedTravelSteps(draft.modes).map((travelStep) => {
                        const current = step === travelStep;
                        return (
                          <div
                            key={travelStep}
                            data-travel-step={travelStep}
                            hidden={!current}
                            aria-hidden={!current || undefined}
                            inert={!current || undefined}
                            className={current ? "flex min-h-full flex-col" : "hidden"}
                          >
                            {travelScreens[travelStep]}
                          </div>
                        );
                      })}
                    </section>
                  </>
                ) : (
                  <section ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-5">
                    {activeScreen}
                  </section>
                )}
              </div>
            </div>
            {step === "modes" && <Modes value={draft.modes} onSave={saveModes} onClose={closeModes} />}
          </>
        )}
      </div>
    </div>
  </main>
);
```
