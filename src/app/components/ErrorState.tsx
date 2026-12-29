import { AlertTriangle } from 'lucide-react'
import { Button } from './Button'

interface ErrorStateProps {
  title?: string
  description?: string
  onRetry?: () => void
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'An unexpected error occurred. Please try again.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 rounded-[var(--ps-radius-lg)] border border-rose/20 bg-[var(--ps-tint-rose)] py-16 text-center"
      role="alert"
    >
      <AlertTriangle className="text-[var(--ps-bold-pink)]" size={28} aria-hidden="true" />
      <h3 className="font-[family-name:var(--ps-font-heading)] text-lg font-bold text-[var(--ps-text-primary)]">
        {title}
      </h3>
      <p className="max-w-md text-sm text-[var(--ps-text-muted)]">{description}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
