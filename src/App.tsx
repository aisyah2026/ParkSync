import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LandingPage } from './app/pages/LandingPage'
import { CampusPlaceholderPage } from './app/pages/CampusPlaceholderPage'
import { ShowcasePlaceholderPage } from './app/pages/ShowcasePlaceholderPage'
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
        <Route path="/campus" element={<CampusPlaceholderPage />} />
        <Route path="/showcase" element={<ShowcasePlaceholderPage />} />
        {/* Vercel serves index.html on unknown paths; redirect legacy/hash-style paths home. */}
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
