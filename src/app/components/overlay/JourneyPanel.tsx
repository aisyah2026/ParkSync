import { ArrowLeft } from 'lucide-react'
import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useSidePanels } from '../../../hooks/useMediaQuery'
import { sheetHeights, type SheetSnap } from './sheet'

interface JourneyPanelProps {
  title: string
  eyebrow?: string
  backTo?: string
  backLabel?: string
  children: ReactNode
  /** Ends the side panel after its content instead of at the bottom edge. */
  fit?: boolean
  /** Extra control at the end of the heading row. */
  action?: ReactNode
  /** Actions that stay visible while the content scrolls. */
  footer?: ReactNode
  /** Sheet position, held by the map layout so the map can make room. */
  snap: SheetSnap
  onSnapChange: (snap: SheetSnap) => void
}

const order: SheetSnap[] = ['peek', 'half', 'full']

/**
 * Floating side panel on tablet and desktop, bottom sheet on phones. The sheet
 * snaps to three heights by drag, by tapping the handle, or with arrow keys.
 */
export function JourneyPanel({ title, eyebrow, backTo, backLabel = 'Back', children, action, footer, fit = false, snap, onSnapChange }: JourneyPanelProps) {
  const side = useSidePanels()
  const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null)
  const sheet = useRef<HTMLElement>(null)
  const [dragHeight, setDragHeight] = useState<number | null>(null)

  const release = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current) return
    const { moved } = drag.current
    drag.current = null
    if (moved && dragHeight !== null) {
      const share = dragHeight / window.innerHeight
      onSnapChange(order.reduce((best, item) => (Math.abs(sheetHeights[item] - share) < Math.abs(sheetHeights[best] - share) ? item : best)))
    } else if ((event.target as HTMLElement).closest('[data-handle]')) {
      onSnapChange(snap === 'full' ? 'half' : snap === 'half' ? 'full' : 'half')
    }
    setDragHeight(null)
  }

  const heading = (
    <div className="flex items-center gap-2">
      {backTo && (
        <Link to={backTo} aria-label={backLabel} title={backLabel} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full text-royal-deep transition-colors hover:bg-white">
          <ArrowLeft size={22} strokeWidth={2.5} aria-hidden="true" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        {eyebrow && <p className="text-sm text-ink">{eyebrow}</p>}
        <h1 className="font-heading text-xl leading-tight font-extrabold tracking-tight text-balance md:text-[1.4rem]">{title}</h1>
      </div>
      {action}
    </div>
  )

  if (side) {
    return (
      <section aria-label={title} className={`ps-panel ps-enter absolute top-[calc(var(--ps-appbar)+1.75rem)] left-4 ${fit ? 'max-h-[calc(100dvh-var(--ps-appbar)-2.75rem)]' : 'bottom-4'} z-30 flex w-[var(--ps-panel-width)] flex-col overflow-hidden rounded-card`}>
        <header className="px-5 pt-5 pb-3">{heading}</header>
        <div className="ps-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <footer className="border-t border-line bg-white/60 p-4">{footer}</footer>}
      </section>
    )
  }

  return (
    <section
      ref={sheet}
      aria-label={title}
      className={`ps-panel ps-sheet-in absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-[1.9rem] ${dragHeight === null ? 'transition-[height] duration-400 ease-[var(--ps-ease-out)] motion-reduce:transition-none' : ''}`}
      style={{ height: dragHeight ?? `${sheetHeights[snap] * 100}dvh` }}
    >
      <header
        className="shrink-0 cursor-grab touch-none px-5 pb-3"
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest('a, button:not([data-handle])')) return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { y: event.clientY, height: sheet.current?.offsetHeight ?? 0, moved: false }
        }}
        onPointerMove={(event) => {
          if (!drag.current) return
          const distance = drag.current.y - event.clientY
          if (Math.abs(distance) > 6) drag.current.moved = true
          if (drag.current.moved) setDragHeight(Math.min(window.innerHeight * 0.88, Math.max(110, drag.current.height + distance)))
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <button
          type="button"
          data-handle
          aria-label={snap === 'full' ? 'Shrink panel' : 'Expand panel'}
          aria-expanded={snap !== 'peek'}
          className="mx-auto -mb-3 grid h-11 w-24 place-items-center rounded-full"
          // Assistive technology clicks without pointer events (detail is 0).
          onClick={(event) => { if (event.detail === 0) onSnapChange(snap === 'full' ? 'half' : 'full') }}
          onKeyDown={(event) => {
            const step = { ArrowUp: 1, ArrowDown: -1 }[event.key]
            if (step) {
              event.preventDefault()
              onSnapChange(order[Math.min(2, Math.max(0, order.indexOf(snap) + step))]!)
            } else if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              onSnapChange(snap === 'full' ? 'half' : 'full')
            }
          }}
        >
          <span className="-mt-3 h-1.5 w-12 rounded-full bg-sky-soft" />
        </button>
        {heading}
      </header>
      <div tabIndex={0} className="ps-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5 focus-visible:-outline-offset-4">{children}</div>
      {footer && snap !== 'peek' && <footer className="shrink-0 border-t border-line bg-white/70 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</footer>}
    </section>
  )
}
