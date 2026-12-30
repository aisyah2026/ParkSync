# Known limitations

As of Part 6A.2d. The last column is the approved phase that resolves the item.

## Current visual limitations

| Limitation | Phase |
| --- | --- |
| Campus views and Director Mode cameras are still pictures with pan, zoom and dissolves. Nothing moves through 3D | 7B, 7C, 8B |
| The landing page says "3D model you can fly around" and "real-time availability". That is approved wording for the finished product, and it is not true of the current build | 7C and 6B, or reword before any public release |
| Moving cars appear only in the wide views, because the close-up stills already contain parked cars | 8B |
| The number of cars in a still does not follow the data. Only Faculty zone A has a second still that shows it full | 7B, 8B |
| The landscaping switch works only in the campus overview | 7B |
| Time of day has its own still in two views. The others use a colour grade | 8B |
| Below 1024 px, Director Mode has scenarios, playback and recording only. This is a desktop tool by design | None planned |
| On phones, some map markers sit close together, so their touch areas overlap. Every place is also in the list below the map | 7C |

## Temporary data limitations

| Limitation | Phase |
| --- | --- |
| All areas, capacities, permissions and counts are invented | 6B, 7A |
| The clock is fixed at 10:20 AM in the application and campus | 6B |
| The landing page reads its figures directly from `demoZones.ts` | 6B |
| Results follow a hand-made order. Only the role and vehicle filters are real | 6D |
| Typical-day and arrival-time charts are fixed curves, not a model | 6D |
| Full and not-verified notices are raised by the flask (design preview) button | 6C |

## Geographical limitations

| Limitation | Phase |
| --- | --- |
| The campus layout is conceptual and does not describe Universiti Malaya | 7A |
| Distances and times describe the drawing only | 7A, 7C |
| Some walking lines cross a building or the pond | 7A, 7C |
| Navigation moves with a "Next step" button. There is no positioning | 7C |
| Permission to use UM names, likenesses and map data is not confirmed | Before 7A |

## Simulation limitations

| Limitation | Phase |
| --- | --- |
| No simulation engine. Scenarios replay a script | 6B |
| Counts do not change by themselves, and cars on the road do not affect them | 6B, 8B |
| No sensors are modelled. Waves and network lines are decoration tied to an area's status | 8A |
| Camera angle is stored but has no effect. The control says so | 8B |

## Testing limitations

| Limitation | Phase |
| --- | --- |
| Tested only in headless Chromium on Linux. Not tested in Safari, Firefox or Edge, on real phones, with OBS Studio or with a screen reader | 9 |
| No automated tests in the repository. The scripts used for this stage were temporary | 6B for the engine, 9 for the interface |
| Contrast was checked with axe, which cannot judge text over gradients and pictures. Those were checked by eye | 9 |
| Performance was measured on a local build in one browser, not on a phone or a slow connection | 9 |

## Deferred features

| Feature | Phase |
| --- | --- |
| Pure cinematic preset for recording (proposed enhancement, see `DIRECTOR_MODE_INTEGRATION.md`) | 8B |
| Playing scenarios one after another | 8B |
| Single-page rewrite on Vercel, so a refresh works on every route. No `vercel.json` exists | 9 |
| Fonts served from the website instead of Google Fonts | 9 |

Not planned for this project: accounts, bay reservation, a backend, video export inside ParkSync.

## Known bugs

No open functional bug was found in the Part 6A.2d tests. Two known behaviours:

| Behaviour | Phase |
| --- | --- |
| iPhone Safari does not let a page go fullscreen, so the button is hidden there. Recording mode still works without it. Based on browser documentation, not tested on a device | 9 |
| The phone overlay is hidden in Director Mode when less than 560 px is left for the picture, for example with a drawer open on a small laptop | 8B |
