import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ErrorBoundary } from './app/components/ErrorBoundary'
import { PageLoading } from './app/components/PageLoading'
import { LandingPage } from './app/pages/LandingPage'
import { NotFoundPage } from './app/pages/NotFoundPage'
import { ArrivalScreen } from './app/pages/parking/ArrivalScreen'
import { BaysScreen } from './app/pages/parking/BaysScreen'
import { DetailsScreen } from './app/pages/parking/DetailsScreen'
import { IntroPage } from './app/pages/parking/IntroPage'
import { MapHomeScreen } from './app/pages/parking/MapHomeScreen'
import { MapLayout } from './app/pages/parking/MapLayout'
import { NavigateScreen } from './app/pages/parking/NavigateScreen'
import { ParkingAppLayout } from './app/pages/parking/ParkingAppLayout'
import { ResultsScreen } from './app/pages/parking/ResultsScreen'
import { StartPage } from './app/pages/parking/StartPage'
import { useDocumentTitle } from './hooks/useDocumentTitle'

// Loaded on demand, so the landing page and the parking app stay light.
const CampusPage = lazy(() => import('./app/pages/CampusPage').then((page) => ({ default: page.CampusPage })))
const DirectorPage = lazy(() => import('./app/pages/DirectorPage').then((page) => ({ default: page.DirectorPage })))
// Dev-only geographical preview (Phase 7A): technical inspection view, not
// part of the approved public design; the component renders null in
// production builds and the route is unreachable there.
// Development builds only.
const GeographyPreview = import.meta.env.DEV ? lazy(() => import('./geography/GeographyPreview').then((page) => ({ default: page.GeographyPreview }))) : null

// Draws the still pictures of the campus for tools/campus/render.mjs. Development builds only.
const CampusStill = import.meta.env.DEV ? lazy(() => import('./geography/CampusStill').then((page) => ({ default: page.CampusStill }))) : null

/** A page that is downloaded on its own, with its own waiting and error screens. */
const onDemand = (page: ReactNode, label: string) => (
  <ErrorBoundary backTo="/" backLabel="Back to home" description="ParkSync could not load this page. Check your connection, then try again.">
    <Suspense fallback={<PageLoading label={label} />}>{page}</Suspense>
  </ErrorBoundary>
)

function Titles() {
  useDocumentTitle()
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <Titles />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/app" element={<ParkingAppLayout />}>
          <Route index element={<IntroPage />} />
          <Route path="start" element={<StartPage />} />
          <Route element={<MapLayout />}>
            <Route path="map" element={<MapHomeScreen />} />
            <Route path="parking/:destinationId" element={<ResultsScreen />} />
            <Route path="parking/:destinationId/:areaId" element={<DetailsScreen />} />
          </Route>
          <Route path="parking/:destinationId/:areaId/bays" element={<BaysScreen />} />
          <Route path="parking/:destinationId/:areaId/drive" element={<NavigateScreen key="drive" mode="driving" />} />
          <Route path="parking/:destinationId/:areaId/parked" element={<ArrivalScreen key="parked" stage="parked" />} />
          <Route path="parking/:destinationId/:areaId/walk" element={<NavigateScreen key="walk" mode="walking" />} />
          <Route path="parking/:destinationId/:areaId/arrived" element={<ArrivalScreen key="arrived" stage="arrived" />} />
        </Route>
        <Route path="/campus" element={onDemand(<CampusPage />, 'Loading the campus…')} />
        <Route path="/showcase" element={onDemand(<DirectorPage />, 'Loading Director Mode…')} />
        {GeographyPreview && <Route path="/dev/geography" element={onDemand(<GeographyPreview />, 'Loading the geographical preview…')} />}
        {CampusStill && <Route path="/dev/still" element={onDemand(<CampusStill />, 'Loading…')} />}
        {/* Vercel serves index.html on unknown paths; redirect legacy/hash-style paths home. */}
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
