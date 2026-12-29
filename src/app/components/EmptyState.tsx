import type { ReactNode } from 'react'

export type StateIllustration = 'arrival' | 'empty' | 'error' | 'full' | 'location' | 'unverified'

interface EmptyStateProps {
  title: string
  description?: string
  action?: ReactNode
  /** Miniature scene from `public/images/app/state-*.webp`. */
  illustration?: StateIllustration
  /** Smaller artwork and spacing for side panels and sheets. */
  compact?: boolean
  role?: 'alert' | 'status'
}

/** Shared layout for every "nothing to show here" moment, with a next step. */
export function EmptyState({ title, description, action, illustration, compact = false, role }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'px-2 py-3' : 'px-4 py-10'}`} role={role}>
      {illustration && (
        <img
          src={`/images/app/state-${illustration}.webp`}
          width={1000}
          height={717}
          alt=""
          className={`ps-art-shadow h-auto ${compact ? 'w-52' : 'w-72 sm:w-80'}`}
        />
      )}
      <h2 className={`font-heading font-extrabold tracking-tight text-balance text-navy ${compact ? 'mt-3 text-xl' : 'mt-6 text-2xl sm:text-3xl'}`}>
        {title}
      </h2>
      {description && (
        <p className={`mt-2 max-w-md leading-relaxed text-pretty text-ink ${compact ? 'text-[0.95rem]' : 'text-base sm:text-lg'}`}>
          {description}
        </p>
      )}
      {action && <div className="mt-5 flex w-full flex-wrap justify-center gap-3">{action}</div>}
    </div>
  )
}
