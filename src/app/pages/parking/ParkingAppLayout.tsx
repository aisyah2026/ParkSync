import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ErrorBoundary } from '../../components/ErrorBoundary'
import { JourneyNotifications } from '../../notifications/JourneyNotifications'
import { useJourneyNotifications } from '../../../hooks/useJourneyNotifications'
import { paths } from './paths'

/** Frame shared by every full-screen step of the parking journey. */
export function ParkingAppLayout() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  // Watches the canonical simulation for changes to the driver's selection.
  useJourneyNotifications()
  return (
    <div className="ps-parking-app font-body text-navy">
      <ErrorBoundary backTo={paths.map} backLabel="Back to the map">
        <Outlet />
        <JourneyNotifications />
      </ErrorBoundary>
    </div>
  )
}
