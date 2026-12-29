import { RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'
import { EmptyState } from './EmptyState'

interface ErrorStateProps {
  title?: string
  description?: string
  onRetry?: () => void
  /** Extra way forward beside "Try again". */
  action?: ReactNode
  compact?: boolean
}

export function ErrorState({
  title = 'This page hit a roadblock',
  description = 'ParkSync could not load this screen. Your destination and vehicle are still saved.',
  onRetry,
  action,
  compact,
}: ErrorStateProps) {
  return (
    <EmptyState
      role="alert"
      illustration="error"
      title={title}
      description={description}
      compact={compact}
      action={
        <>
          {onRetry && (
            <Button onClick={onRetry}>
              <RotateCw size={18} aria-hidden="true" />
              Try again
            </Button>
          )}
          {action}
        </>
      }
    />
  )
}
