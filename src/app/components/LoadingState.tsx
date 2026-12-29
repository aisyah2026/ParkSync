import { LogoMark } from './LogoMark'

interface LoadingStateProps {
  label?: string
  /** Adds placeholder result cards below the message. */
  cards?: number
}

/** A dot follows a short route around the ParkSync mark while content loads. */
export function LoadingState({ label = 'Loading…', cards = 0 }: LoadingStateProps) {
  return (
    <div role="status">
      <div className="flex flex-col items-center gap-3 py-6">
        <span className="relative grid size-20 place-items-center">
          <svg viewBox="0 0 80 80" className="ps-spin absolute inset-0" fill="none" aria-hidden="true">
            <circle cx="40" cy="40" r="35" stroke="var(--ps-powder)" strokeWidth="6" />
            <path d="M40 5a35 35 0 0 1 35 35" stroke="var(--ps-royal)" strokeWidth="6" strokeLinecap="round" />
            <circle cx="75" cy="40" r="5" fill="var(--ps-rose)" />
          </svg>
          <LogoMark size={34} />
        </span>
        <p className="font-semibold text-ink">{label}</p>
      </div>
      {cards > 0 && (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: cards }, (_, index) => (
            <div key={index} className="flex items-center gap-4 rounded-3xl bg-white/70 p-4">
              <span className="ps-shimmer size-14 rounded-2xl" />
              <span className="flex-1 space-y-2.5">
                <span className="ps-shimmer block h-4 w-3/5 rounded-full" />
                <span className="ps-shimmer block h-3 w-4/5 rounded-full" />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
