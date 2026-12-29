import { Component, type ReactNode } from 'react'
import { buttonClasses } from './buttonStyles'
import { ErrorState } from './ErrorState'

interface ErrorBoundaryProps {
  children: ReactNode
  /** Where the second button goes. */
  backTo: string
  backLabel: string
  description?: string
}

/**
 * Catches a crash, or a part of the site that failed to download, and offers a
 * way back. Both buttons load a fresh page, because a failed download is
 * remembered until then. The address and the driver's choices survive a reload.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    const { children, backTo, backLabel, description } = this.props
    if (!this.state.failed) return children
    return (
      <main className="ps-parking-app ps-atmosphere grid min-h-dvh place-items-center font-body text-navy">
        <ErrorState
          description={description}
          onRetry={() => window.location.reload()}
          action={<a href={backTo} className={buttonClasses('secondary')}>{backLabel}</a>}
        />
      </main>
    )
  }
}
