import { Loader2 } from 'lucide-react'

interface LoadingStateProps {
  label?: string
}

export function LoadingState({ label = 'Loading…' }: LoadingStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16" role="status">
      <Loader2 className="animate-spin text-[var(--ps-cerulean)]" size={28} aria-hidden="true" />
      <p className="text-sm text-[var(--ps-text-muted)]">{label}</p>
    </div>
  )
}
