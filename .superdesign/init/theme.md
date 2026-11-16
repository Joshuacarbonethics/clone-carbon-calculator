# Theme

## Compact token summary

- Framework: Tailwind CSS 4 with CSS custom properties.
- Font: Public Sans, weights 300–700; fallback system sans-serif.
- Primary navy: `#0A3E6D`.
- Text: ink `#2A2728`, label `#564E50`, muted `#949494`.
- Lines: `#E0E0E0`.
- Frost surfaces: `#f3fbfd`, `#e9f6fe`, `#EAF6FD`, `#D9F1F8`, `#BCDEED`, `#6E8FA6`.
- Success/accent: turquoise `#5EB7A9` / badge `#51B9A6`.
- Error: coral `#FDEAEC`, `#BC787A`, `#825050`.
- Default radius: `0.625rem`; cards commonly use 10–16px radii.
- Desktop breakpoint: `64.0625rem`; content remains portrait-first at max width 430px.

## Raw `web/app/globals.css`

```css
@import "tailwindcss";
@import "leaflet/dist/leaflet.css";

:root{
  --navy:#0A3E6D; --ink:#2A2728; --label:#564E50; --muted:#949494;
  --line:#E0E0E0; --white:#FDFDFD;
  --frost-25:#f3fbfd; --frost-50:#e9f6fe; --frost-200:#EAF6FD; --frost-300:#D9F1F8;
  --frost-400:#BCDEED; --frost-700:#6E8FA6;
  --sand-100:#FDF8E5; --sand-400:#E6D29E; --sand-500:#CDB582; --sand-800:#806D48;
  --turquoise-500:#5EB7A9; --coral-100:#FDEAEC; --coral-500:#BC787A; --coral-700:#825050;
  --radius:0.625rem;
  --font-sans: var(--font-public-sans), system-ui, -apple-system, sans-serif;
}
@theme inline{
  --breakpoint-lg: 64.0625rem;
  --color-navy:var(--navy); --color-ink:var(--ink); --color-label:var(--label);
  --color-muted:var(--muted); --color-line:var(--line);
  --color-frost-25:var(--frost-25); --color-frost-50:var(--frost-50);
  --color-frost-200:var(--frost-200); --color-frost-300:var(--frost-300);
  --color-frost-400:var(--frost-400); --color-frost-700:var(--frost-700);
  --color-sand-100:var(--sand-100); --color-sand-400:var(--sand-400);
  --color-sand-500:var(--sand-500); --color-sand-800:var(--sand-800);
  --color-turquoise-500:var(--turquoise-500);
  --color-coral-100:var(--coral-100); --color-coral-500:var(--coral-500);
  --color-coral-700:var(--coral-700);
  --font-sans:var(--font-sans);
}

h1[tabindex="-1"]:focus{ outline:none; }
```

There is no Tailwind config file; Tailwind 4 tokens are declared in CSS.
