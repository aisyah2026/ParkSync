import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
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

// Loaded on demand, so the landing page and the parking app stay light.
const CampusPage = lazy(() => import('./app/pages/CampusPage').then((page) => ({ default: page.CampusPage })))
const DirectorPage = lazy(() => import('./app/pages/DirectorPage').then((page) => ({ default: page.DirectorPage })))
const blank = <div className="h-dvh bg-powder" aria-busy="true" />

export default function App() {
  return (
    <BrowserRouter>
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
        <Route path="/campus" element={<Suspense fallback={blank}><CampusPage /></Suspense>} />
        <Route path="/showcase" element={<Suspense fallback={blank}><DirectorPage /></Suspense>} />
        {/* Vercel serves index.html on unknown paths; redirect legacy/hash-style paths home. */}
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
