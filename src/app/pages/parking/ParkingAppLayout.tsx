import { Component, useEffect, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ButtonLink } from '../../components/ButtonLink'
import { ErrorState } from '../../components/ErrorState'
import { AreaChangeNotice } from './AreaChangeNotice'
import { paths } from './paths'

/** Catches a crash in any parking screen and offers a way back. */
class ScreenBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="ps-atmosphere grid h-dvh place-items-center">
        <ErrorState onRetry={() => this.setState({ failed: false })} action={<ButtonLink to={paths.map} variant="secondary" onClick={() => this.setState({ failed: false })}>Back to the map</ButtonLink>} />
      </main>
    )
  }
}

/** Frame shared by every full-screen step of the parking journey. */
export function ParkingAppLayout() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  return (
    <div className="ps-parking-app font-body text-navy">
      <ScreenBoundary>
        <Outlet />
        <AreaChangeNotice />
      </ScreenBoundary>
    </div>
  )
}
