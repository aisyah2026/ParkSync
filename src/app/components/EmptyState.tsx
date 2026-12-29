import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--ps-radius-lg)] border border-dashed border-[var(--ps-border)] py-16 text-center">
      <h3 className="font-[family-name:var(--ps-font-heading)] text-lg font-bold text-[var(--ps-text-primary)]">
        {title}
      </h3>
      {description && <p className="max-w-md text-sm text-[var(--ps-text-muted)]">{description}</p>}
      {action}
    </div>
  )
}
