# ParkSync — Visual Design Specification

## 1. Design Status

- Project: ParkSync
- Institution: Universiti Malaya
- Design version: 2.0
- Visual direction: Soft Cloud Mobility
- Appearance: Light mode
- Current development stage: Part 6A.2d, final visual polish and handover (built, awaiting approval)
- The approved landing page (Part 6A.2a) is the master visual reference for every other screen.
- The parking application (Part 6A.2b), and the Interactive Campus and Director Mode (Part 6A.2c), are approved.

This document supersedes the previous Vibrant Transit visual specification. All future visual development must follow this document and the approved reference images.

## 2. Brand Identity

Brand name: ParkSync

Subtitle: Universiti Malaya

Tagline: Find. Park. Navigate.

Brand personality:

- Approachable
- Innovative
- Intelligent
- Futuristic
- Calm
- Premium
- User-friendly

Preserve the selected road-inspired P logo. Do not replace it with a generic parking or navigation icon.

## 3. Approved Visual References

The following images are stored in `docs/design-references/`:

- `01-original-inspiration.png`: Original Smart GPS Navigation website inspiration.
- `02-approved-landing-page.png`: Approved ParkSync landing page.
- `03-approved-design-board.png`: Master reference for the complete website.
- `04-parksync-logo.png`: Approved logo reference.

The approved design board is the primary layout reference.

The approved landing page and original inspiration establish the desired atmosphere, lighting, colour softness and visual depth.

Where older references contain conflicting colour palettes, follow this document and the latest approved landing page.

## 4. Colour Palette

| Token | Colour | HEX |
|---|---|---|
| Cloud White | Main background | #EFF4FC |
| Powder Blue | Atmospheric background | #DCE7F8 |
| Sky Blue | Decorative surfaces | #B9CFF0 |
| Royal Blue | Primary brand | #3975D5 |
| Rose Pink | Action accent | #EF476F |
| Midnight Navy | Primary text | #14284D |
| White | Glass surfaces | #FFFFFF |

These colours are provisional design tokens based on the approved visual references.

Complementary shades may be introduced for gradients, shadows, highlights and accessible status indicators.

All colours must be centralised in the theme configuration.

Availability colours used in the application:

| Status | Colour | Symbol |
|---|---|---|
| Available | Royal Blue | Tick |
| Filling | Amber #D6830C | Gauge |
| Busy | Rose Pink | Triangle |
| Full | Deep Rose #CF2D58 | Barred circle |
| Not verified | Violet #7B68B5 | Question mark |

The application uses slightly deeper royal and rose shades than the landing page, set in `.ps-parking-app` in `tokens.css`, so that small text reaches a contrast of 4.5 to 1.

Unverified changed from amber to violet in Part 6A.2b, so that it cannot be mistaken for "filling".

## 5. Typography

Headings: Manrope.

Body and interface: Inter.

Use confident headlines, clear hierarchy, comfortable spacing and readable supporting text.

Avoid excessive text and unnecessarily dense layouts.

The smallest interface text is 13 px (`--ps-text-small`, `text-xs` in Tailwind). The phone inside Director Mode is a scaled picture of the application, so its text follows the size of the phone.

## 6. Art Direction

The website must maintain a soft, airy, cloud-inspired atmosphere.

Required characteristics:

- Powder-blue atmospheric gradients.
- Soft white clouds.
- Frosted glass surfaces.
- Floating pill-shaped navigation bars.
- Rounded buttons and cards.
- Diffused shadows.
- Gentle white highlights.
- Floating information widgets.
- Isometric miniature 3D illustrations.
- Organic background shapes.
- Layered visual compositions.
- Soft blue and pink accents.
- Generous but purposeful spacing.

Avoid:

- Flat grey backgrounds.
- Harsh shadows.
- Sharp rectangular layouts.
- Generic administrative dashboard styling.
- Excessive dark surfaces.
- Excessive borders.
- Repetitive card grids.
- Oversaturated colours.
- Large empty areas without visual purpose.
- Generic stock illustrations.
- Excessive visual clutter.

## 7. Website Routes

### Landing Page — /

Include a floating navigation bar, brand identity, large headline, tagline, concise introduction, primary call-to-action and secondary demonstration action.

The main visual focal point is an isometric smartphone containing a miniature university campus, navigation routes and floating parking information.

Introduce the three main experiences and explain the benefits of ParkSync.

### Parking Application — /app

Provide a premium application introduction and the actual driver-facing interface.

Required application screens:

- User role selection.
- Vehicle selection.
- Campus map and destination search.
- Recommended parking results.
- Parking details.
- Historical and arrival-time predictions.
- Individual parking bay selection.
- Navigation.
- Parking-full notifications.
- Unverified availability notifications.

Prioritise map readability and ease of use.

#### Application layout rules (Part 6A.2b)

- The map fills the screen. Side panels float over it from 768 px, and a bottom sheet with three heights replaces them below that.
- Clouds and decorative artwork appear only on the introduction, role, parked and arrival screens. They never sit over a map, a bay layout or directions.
- Royal blue means driving and parking. Rose means the walking route, the destination, the driver's own choice and the main action.
- Availability always has a symbol and a word as well as a colour. An unverified area shows a question mark and never a number of free spaces.
- Current figures carry the label "simulated". Predictions use a dashed line, a likely range, and the words "Not a guarantee".
- Every map, bay layout and route view says that it is conceptual or illustrative.
- A notice offers alternatives but never selects one, and it never changes the destination.

### Interactive Campus — /campus

Provide an immersive miniature 3D campus introduction and exploration interface.

Include:

- Interactive campus viewport.
- Landmark search.
- Parking markers.
- Camera controls.
- Parking availability.
- Parking area details.
- Map legend.
- Search and filtering.

#### Campus layout rules (Part 6A.2c)

- The campus fills the screen edge to edge. Every panel floats and can be put away.
- Views change with a slow blend and a gentle push, never a hard cut. With reduced motion they only cross-fade.
- A visible note says that the campus is conceptual, the data is simulated and each view is a still picture.
- Landmark names are white. Parking markers use the availability colours, symbols and words of the application.
- Blue lines are driving, rose dotted lines are walking, as in the application.
- Clouds may frame the edge of a wide view, never a marker or a route.

### Director Mode — /showcase

Provide a cinematic simulation interface with:

- Large preview viewport.
- Scenario selection.
- Playback controls.
- Camera presets.
- Simulation speed.
- Occupancy event controls.
- Sensor failure controls.
- Overlay visibility.
- Full-screen presentation.
- Before-and-after comparison.

The interface should resemble a professional creative production tool while maintaining the ParkSync design language.

#### Director layout rules (Part 6A.2c)

- The campus fills the whole screen. Tools float at the edges, with one drawer open at a time.
- Director Mode stages a demonstration. It does not manage parking.
- Recording mode shows only the campus and the chosen overlays. The exit button fades after three seconds and returns when the pointer moves. Esc always leaves.
- Every overlay has its own switch, and the same switches appear in the Overlays panel and the Record menu.
- The simulated-data notice stays on screen while any simulated overlay is shown. Its switch is locked until then.
- Choosing another scenario clears the manual scene and camera choices of the one before. Overlay switches are kept.
- Overlay text grows with the screen, so it stays readable in a recording.
- Any distance in the comparison is labelled illustrative. Industry 5.0 texts say "could" or "potentially" for benefits that have not been measured.
- A control that does nothing yet is labelled with the phase that brings it.

### System States

Provide matching 404, loading, empty, error, full-parking and unverified-availability states.

Every route has a loading state and an error state with a way back (`PageLoading`, `ErrorBoundary`).

## 8. Campus Landmarks

The prototype must support the following planned destinations:

1. UM Chancellery.
2. Dewan Tunku Canselor.
3. UM Central.
4. Faculty of Computer Science and Information Technology.
5. Kolej Kediaman Kesepuluh.
6. Kolej Kediaman Kedua.
7. Pusat Perubatan Universiti Malaya (PPUM).
8. UM Sports Centre.
9. Faculty of Law.

Actual geographical layouts, parking capacities and permissions require verification.

PPUM parking may require separate access rules.

## 9. Visual Assets

Use high-quality, soft-lit, miniature 3D illustrations.

Planned assets include:

- Isometric smartphone campus illustration.
- Floating smartphone application mockup.
- Miniature university campus.
- Landmark building illustrations.
- Decorative clouds.
- Parking markers.
- Navigation graphics.
- IoT visualisation elements.
- Friendly system-state illustrations.

Store reusable website assets in `public/images/` or `public/branding/`.

Keep design reference images separate from production assets.

Do not use entire reference screenshots as website backgrounds. Text, buttons and interactive controls must be actual frontend components.

## 10. Motion Design

Use gentle and sophisticated motion:

- Slowly drifting clouds.
- Floating illustrations.
- Animated parking markers.
- Animated navigation paths.
- Soft entrance animations.
- Smooth page transitions.
- Subtle hover effects.
- Gentle parallax.

Respect reduced-motion preferences.

Reserve extravagant cinematic effects for the 3D simulation and Director Mode.

## 11. Reusable Components

Maintain consistent components for:

- Navigation bars.
- Brand logo.
- Primary and secondary buttons.
- Glass cards.
- Parking availability cards.
- Search fields.
- Status indicators.
- Map markers.
- Charts.
- Notifications.
- Dialogs.
- Mobile navigation.
- Loading and error states.

Centralise design tokens for colours, gradients, spacing, typography, border radii and shadows.

Application components added in Part 6A.2b live in `src/app/components/`:

- `map/`: CampusMap, MapControls, MapMarkers.
- `overlay/`: JourneyPanel (side panel or bottom sheet), Popover, NoticeDialog.
- `navigation/`: NavigationScene, InstructionPanel.
- `parking/`: AppBar, DestinationSearch, ParkingResultCard, OccupancyMeter, AvailabilityBadge, StatusLegend, BayMap, BayTile, AggregateAreaView, AlternativesComparison, PreferenceControls, PreferenceMenu, VehicleIcons, PhonePreview.
- `parking/charts/`: ChartFrame, ArrivalForecastChart, TypicalDayChart.

Campus and director components added in Part 6A.2c:

- `src/app/components/FloatingBar`: the glass bar shared by the application, campus and director pages.
- `src/campus/viewport/`: CampusViewport, ShotLayer.
- `src/campus/layers/`: AreaLayer, RouteLayer, TrafficLayer, SensorLayer, ConnectivityLayer, DetectionLayer, and the markers.
- `src/campus/panels/`: CampusPanel, CampusCounter, LayerPanel, ViewDock, ViewControls.
- `src/showcase/`: DirectorViewport, `panels/` (ScenarioRail, ToolPanel, Timeline, Transport, Slider, Toggle), `overlays/` (PresentationOverlays, FlowStrip), `phone/` (ScenarioPhone).

Shared components added in Part 6A.2d: `ErrorBoundary` and `PageLoading` in `src/app/components/`, and `OverlaySwitches` in `src/showcase/panels/`. `Card`, `PageHeader` and `StatusIndicator` were removed because nothing used them.

## 12. Responsive Design

The parking application must support mobile, tablet and desktop.

The landing page must adapt naturally to smaller screens without losing its visual identity.

The interactive campus and cinematic showcase should be desktop-optimised.

Maintain accessible contrast, keyboard navigation, readable typography and suitable touch targets.

## 13. Technical Constraints

Preserve the existing React, TypeScript, Vite and Zustand architecture.

Keep presentation components separate from simulation logic.

All parking data and IoT events are simulated.

Do not introduce a real backend, external database or paid API without approval.

Do not overwrite existing functional components unnecessarily.

Do not push or deploy changes without explicit approval.

## 14. Design Approval Workflow

Visual development will proceed incrementally:

- 6A.2a: Design system and landing page.
- 6A.2b: Parking application screens.
- 6A.2c: Interactive Campus and Director Mode.
- 6A.2d: Final visual polish and Claude handover.

Stop for approval after each stage.

Functional development resumes in ILMUcode after the visual handover.

## 15. Design Quality Standard

A technically functional but visually generic website is not sufficient.

Compare all rendered pages against the approved visual references.

Maintain the soft cloud atmosphere, visual depth, premium typography and cohesive brand identity across every experience.

Document any missing assets, design deviations or implementation limitations.

## 16. Design Change Log

Version 1.0: Original Vibrant Transit visual direction.

Version 2.0: Replaced the original palette with the Soft Cloud Mobility direction. Approved the cloud-inspired landing page and full website design board. Added PPUM, UM Sports Centre and Faculty of Law to the planned campus coverage.

Part 6A.2b (29 December 2026): Landing page approved. Designed the parking application, its notices and its system states. Added application layout rules, availability symbols and the violet unverified colour.

Part 6A.2c (29 December 2026): Parking application approved. Designed the Interactive Campus and Director Mode. Added campus layout rules, director layout rules and the evening colour grade.

Part 6A.2d (29 December 2026): Interactive Campus and Director Mode approved. Raised the smallest text to 13 px, redesigned the 404 page, gave every Director Mode overlay its own switch, and removed the old token names. No change to the palette, artwork or layouts.
