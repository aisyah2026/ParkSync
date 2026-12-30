import { Ban, CircleHelp, FlaskConical, LoaderCircle, LocateOff, RotateCcw, SearchX, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useDesignPreviewStore, type ScreenState } from '../../../stores/useDesignPreviewStore'
import { Popover } from '../overlay/Popover'

const states: { id: ScreenState; label: string; Icon: LucideIcon }[] = [
  { id: 'loading', label: 'Loading', Icon: LoaderCircle },
  { id: 'no-parking', label: 'No suitable parking', Icon: SearchX },
  { id: 'no-location', label: 'Location unavailable', Icon: LocateOff },
  { id: 'error', label: 'Something went wrong', Icon: TriangleAlert },
]
const row = 'flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-[0.95rem] font-semibold transition-colors hover:bg-white'

interface PreviewMenuProps {
  /** Area that the full and unverified notices will be about. */
  area: { id: string; name: string } | null
  /** Screen states belong to the map screens only. */
  allowScreenStates?: boolean
  side?: 'bottom' | 'top'
}

/** Temporary design-stage switchboard. See `useDesignPreviewStore`. */
export function PreviewMenu({ area, allowScreenStates = true, side }: PreviewMenuProps) {
  const { screenState, changes, announceChange, showScreenState, reset } = useDesignPreviewStore()
  const active = Boolean(screenState) || Object.keys(changes).length > 0
  return (
    <Popover
      title="Design preview"
      side={side}
      triggerLabel="Preview notifications and states"
      triggerClassName={`relative grid size-11 place-items-center rounded-full transition-colors ${side === 'top' ? 'ps-panel' : 'ps-well'} text-royal-deep hover:text-navy`}
      trigger={
        <>
          <FlaskConical size={20} strokeWidth={2.3} aria-hidden="true" />
          {active && <span className="absolute top-0.5 right-0.5 size-3 rounded-full border-2 border-white bg-rose" />}
        </>
      }
    >
      {(close) => (
        <>
          <p className="font-heading text-lg font-extrabold">Design preview</p>
          <p className="mt-1 text-sm leading-snug text-ink">Temporary buttons that show what drivers see when something changes.</p>
          {area && (
            <div className="mt-4">
              <p className="px-3 text-sm text-ink">{area.name}</p>
              <button type="button" className={row} onClick={() => { close(); announceChange(area.id, 'full') }}><Ban size={19} className="text-rose-deep" aria-hidden="true" />Becomes full</button>
              <button type="button" className={row} onClick={() => { close(); announceChange(area.id, 'unverified') }}><CircleHelp size={19} className="text-[var(--ps-status-unverified)]" aria-hidden="true" />Readings stop</button>
            </div>
          )}
          {allowScreenStates && (
            <div className="mt-3 border-t border-line pt-3">
              {states.map(({ id, label, Icon }) => (
                <button key={id} type="button" aria-pressed={screenState === id} className={`${row} aria-pressed:bg-white aria-pressed:text-royal-deep`} onClick={() => { close(); showScreenState(id) }}>
                  <Icon size={19} className="text-royal" aria-hidden="true" />{label}
                </button>
              ))}
            </div>
          )}
          <button type="button" disabled={!active} className={`${row} mt-3 border-t border-line pt-1 disabled:opacity-45`} onClick={() => { close(); reset() }}>
            <RotateCcw size={19} className="text-ink" aria-hidden="true" />Reset previews
          </button>
        </>
      )}
    </Popover>
  )
}
