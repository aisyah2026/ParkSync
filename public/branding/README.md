# ParkSync branding assets

Place the official ParkSync logo here:

- `logo.svg` — clean transparent logo (referenced by `BrandLogo.tsx` when available)
- `favicon.svg` — currently a temporary placeholder favicon

Until `logo.svg` exists, the app renders a clearly identified temporary
typographic brand mark (a pink "P" over the ParkSync wordmark). To switch to
the real asset, export the logo as an SVG into this folder and update
`src/app/components/BrandLogo.tsx` to render `<img src="/branding/logo.svg">`.

**Do not redesign the logo.** Use the approved master visual references.
