import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './theme/tokens.css'
import './index.css'
import App from './App.tsx'
import { DevSimulationHarness } from './app/components/DevSimulationHarness'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <DevSimulationHarness />
  </StrictMode>,
)

