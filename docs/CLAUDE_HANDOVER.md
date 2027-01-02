# Handover from Claude to ILMUcode

> Older handover, from Part 6A.2d. The current one is `CLAUDE_HANDOVER.md` in the project root.

Start here. This describes the project at the end of Part 6A.2d (29 December 2026).

## 1. Overview

ParkSync is an academic prototype of a smart parking system for Universiti Malaya. It has four experiences: a landing page, a parking application for drivers, an Interactive Campus, and Director Mode for the demonstration video.

The interface is complete and approved up to Part 6A.2c. **Everything behind it is demonstration data, scripts and still pictures.** The next stage is Part 6B, the simulation engine.

| Read | For |
| --- | --- |
| `DESIGN.md` | The approved look and the layout rules |
| `docs/SIMULATION_INTEGRATION.md` | Parts 6B to 6D |
| `docs/CAMPUS_3D_INTEGRATION.md` | Phase 7 |
| `docs/DIRECTOR_MODE_INTEGRATION.md` | Phase 8 |
| `docs/KNOWN_LIMITATIONS.md` | Limitations and known issues, with the phase for each |
| `docs/DEVELOPMENT_PROGRESS.md` | Approved roadmap and the history of each stage |

## 2. Completed stages

6A technical foundation, 6A.1 initial visual refinement, 6A.2a landing page and design system, 6A.2b parking application, 6A.2c Interactive Campus and Director Mode: approved. 6A.2d final polish and handover: built, awaiting approval.

## 3. Technology

React 19, TypeScript 7.1 (strict), Vite 8, Tailwind CSS 4, React Router 7, Zustand 5, Recharts 3, Lucide icons, oxlint. Three.js, React Three Fiber, Drei and GSAP are installed for Phases 7 and 8 and are not imported yet.

There is no backend, login, database, paid API or environment variable.

## 4. Install, run and build

Use Node.js 22 or later (tested with 22.24).

```bash
npm ci            # install from the lockfile
npm run dev       # http://localhost:5173
npm run lint      # oxlint, expected: 0 warnings and 0 errors
npm run build     # type check, then a production build in dist/
npm run preview   # serve dist/ locally
```

`dist/` is a static single-page site. The host must send unknown paths to `index.html`. `npm run preview` does that already. On Vercel it needs a rewrite, which is part of Phase 9.

## 5. Routes

| Route | Screen | Component |
| --- | --- | --- |
| `/` | Landing page | `LandingPage` |
| `/app` | Introduction | `IntroPage` |
| `/app/start` | Role and vehicle | `StartPage` |
| `/app/map` | Map and search | `MapHomeScreen` in `MapLayout` |
| `/app/parking/:destinationId` | Results | `ResultsScreen` in `MapLayout` |
| `/app/parking/:destinationId/:areaId` | Details and predictions | `DetailsScreen` in `MapLayout` |
| `…/bays` | Bay choice | `BaysScreen` |
| `…/drive`, `…/walk` | Navigation previews | `NavigateScreen` |
| `…/parked`, `…/arrived` | Arrival | `ArrivalScreen` |
| `/campus?view=&landmark=&area=` | Interactive Campus | `CampusPage`, loaded on demand |
| `/showcase` | Director Mode | `DirectorPage`, loaded on demand |
| `*` | 404 | `NotFoundPage` |

## 6. Major components

| Folder | Holds |
| --- | --- |
| `src/app/pages/` | Route pages |
| `src/app/components/` | Shared interface. `AppShell` is the landing frame, `FloatingBar` the bar of the full-screen pages, `ErrorBoundary` and `PageLoading` the route states |
| `src/app/components/map`, `overlay`, `navigation`, `parking` | Application map, sheets and dialogs, directions, parking cards and charts |
| `src/campus/` | Scene data, projection, viewport, layers, panels |
| `src/showcase/` | Scenarios, playback, overlays, tools, phone |
| `src/theme/` | `tokens.css`, `effects.css`, `motion.css`, and `index.ts` for charts |

## 7. State and data flow

| Store | Holds | Saved |
| --- | --- | --- |
| `useParkSyncStore` | Role, vehicle, destination, area, bay | Yes, `parksync-preferences` in LocalStorage |
| `useParkSyncStore` | Scenario, playback status, speed | No |
| `useShowcaseStore` | Director playhead, switches, camera, overlays | No |
| `useDesignPreviewStore` | Temporary preview states from the flask button | No |

Parking data reaches the screens through `src/hooks/useParkingData.ts`. The landing page is the one exception. `docs/SIMULATION_INTEGRATION.md` has the diagram and every consumer.

## 8. Assets

| Folder | Content |
| --- | --- |
| `public/branding/` | Approved logo, mark and favicon |
| `public/images/landing/` (0.9 MB), `app/` (2.2 MB), `campus/` (4.7 MB) | WebP artwork made for this project |
| `public/models/`, `public/textures/` | Empty, for Phase 7 |
| `src/data/demo/geometry/`, `src/campus/data/geometry/` | Positions exported with the artwork. Keep them in step with the pictures |
| `tools/campus/` | Builds the shared campus file and renders every campus picture from the 3D scene |
| `tools/illustrations/` | Blender source of the phone, pins, clouds and pictograms, and of the superseded fictional campus. Not needed to build |
| `docs/design-references/` | Approved reference images |

The campus pictures come from `tools/campus/render.mjs`. Rendering them all takes about 20 minutes.

## 9. Limitations and known issues

See `docs/KNOWN_LIMITATIONS.md`. No open functional bug is known.

## 10. Test results (29 December 2026)

**Automated checks from the package scripts**

| Check | Result |
| --- | --- |
| `npm ci` from the lockfile | Passed, 0 known vulnerabilities reported |
| `npm run lint` | 0 warnings, 0 errors (one warning before this stage) |
| `npm run build`, with TypeScript | Passed |

**Scripted browser tests**, headless Chromium on the production build. The scripts were temporary and are not in the repository.

| Area | Result |
| --- | --- |
| Driver journey, 1440 px and 390 px, with empty search, full, unverified, no parking, location, loading and error states | 66 of 66 |
| Motorcycle journey | 3 of 3 |
| Campus: seven views, nine landmarks, layers, search, fullscreen, phone size | 55 of 55 |
| Director Mode: seven scenarios, playback, scrubbing, speed, cameras, overlays, recording, fullscreen, no carry-over | 89 of 89 |
| Keyboard focus and shortcuts, reduced motion, refresh and saved choices | 19 of 19 |
| A page whose download fails shows the error screen | Passed |
| Layout of 15 pages at 390, 768, 1024, 1280, 1440 and 1920 px | No horizontal overflow, cut text or missing picture |
| axe accessibility rules, 22 addresses at 390, 768 and 1440 px | One kind of finding: overlapping touch areas of some map markers on small screens |
| Browser console | No errors in the tests above |

A few fullscreen, focus and timing checks failed when several suites ran at the same time. Each passed when repeated with less load. The numbers above are from the last run on the final code.

**Checked by eye:** screenshots of every page, compared with Part 6A.2c at 390 and 1440 px.

**Not tested:** Safari, Firefox, Edge, real phones, screen readers, OBS Studio, slow networks, Vercel.

**Bundle, minified and gzipped**

| File | Before 6A.2d | Now | Loaded |
| --- | --- | --- | --- |
| Main JavaScript | 150.3 kB | 150.9 kB | Always |
| CSS | 18.6 kB | 18.4 kB | Always |
| Campus and Director shared code | 18.8 kB | 18.9 kB | `/campus`, `/showcase` |
| Campus page | 7.8 kB | 7.9 kB | `/campus` |
| Director page | 20.4 kB | 21.1 kB | `/showcase` |
| Charts | 129.7 kB | 129.7 kB | Parking details only |

The largest picture is `campus-map.webp` at 505 KB. Phones receive a smaller file.

## 11. Git

- Branch: `design-refinement`. One commit for each finished part, on top of the foundation commit `62642ea`.
- Remote: `https://github.com/aisyah2026/ParkSync`. When this was written, `main` and `design-refinement` there were both still at `62642ea`. Nothing from Part 6A.2a onwards has been pushed.
- `main` is an ancestor of this branch, so the merge can fast-forward and has no conflicts as long as `main` does not change first.
- `git log --oneline 62642ea..design-refinement` lists the work to be merged.

### Restore from the bundle

`parksync-6A2d-full.bundle` is standalone. It holds the full history and needs no other repository.

```bash
git clone -b design-refinement parksync-6A2d-full.bundle ParkSync
cd ParkSync
git remote set-url origin https://github.com/aisyah2026/ParkSync.git
npm ci && npm run lint && npm run build
```

Or bring it into an existing clone:

```bash
git bundle verify /path/to/parksync-6A2d-full.bundle
git fetch /path/to/parksync-6A2d-full.bundle design-refinement
git switch design-refinement
git merge --ff-only FETCH_HEAD
```

### Send to GitHub, only after approval

```bash
git push origin design-refinement
```

Then open a pull request from `design-refinement` to `main`, review it and merge it on GitHub. Do not force-push.

## 12. Rules to carry on

- Do not push, merge or deploy without the owner's approval.
- Work one stage at a time, and stop for approval.
- Do not redesign the approved screens. Do not replace detailed artwork with simple shapes.
- Label parking data as simulated and the campus as geographically informed, stylised and illustrative.
- Never present a possible benefit as a measured result, or a bay choice as a reservation.
