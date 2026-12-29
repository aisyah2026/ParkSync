import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LandingPage } from './app/pages/LandingPage'
import { AppPlaceholderPage } from './app/pages/AppPlaceholderPage'
import { CampusPlaceholderPage } from './app/pages/CampusPlaceholderPage'
import { ShowcasePlaceholderPage } from './app/pages/ShowcasePlaceholderPage'
import { NotFoundPage } from './app/pages/NotFoundPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/app" element={<AppPlaceholderPage />} />
        <Route path="/campus" element={<CampusPlaceholderPage />} />
        <Route path="/showcase" element={<ShowcasePlaceholderPage />} />
        {/* Vercel serves index.html on unknown paths; redirect legacy/hash-style paths home. */}
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
