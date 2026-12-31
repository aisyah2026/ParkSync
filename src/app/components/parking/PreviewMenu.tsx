import { FlaskConical, LoaderCircle, LocateOff, RotateCcw, SearchX, TriangleAlert, type LucideIcon } from 'lucide-react'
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
  /** Screen states belong to the map screens only. */
  allowScreenStates?: boolean
  side?: 'bottom' | 'top'
}

/** Interface-state demonstration switchboard (screen states only).
 *  The occupancy previews it used to raise were removed in Phase 6C:
 *  full and unverified notices now come from the live simulation. */
export function PreviewMenu({ allowScreenStates = true, side }: PreviewMenuProps) {
  const { screenState, showScreenState, reset } = useDesignPreviewStore()
  return (
    <Popover
      title="Interface states"
      side={side}
      triggerLabel="Preview interface states"
      triggerClassName={`relative grid size-11 place-items-center rounded-full transition-colors ${side === 'top' ? 'ps-panel' : 'ps-well'} text-royal-deep hover:text-navy`}
      trigger={<FlaskConical size={20} strokeWidth={2.3} aria-hidden="true" />}
    >
      {(close) => (
        <>
          <p className="font-heading text-lg font-extrabold">Interface states</p>
          <p className="mt-1 text-sm leading-snug text-ink">Temporary buttons that show how the screens look while loading or offline.</p>
          {allowScreenStates && (
            <div className="mt-3 border-t border-line pt-3">
              {states.map(({ id, label, Icon }) => (
                <button key={id} type="button" aria-pressed={screenState === id} className={`${row} aria-pressed:bg-white aria-pressed:text-royal-deep`} onClick={() => { close(); showScreenState(id) }}>
                  <Icon size={19} className="text-royal" aria-hidden="true" />{label}
                </button>
              ))}
            </div>
          )}
          <button type="button" className={`${row} mt-3 border-t border-line pt-1`} onClick={() => { close(); reset() }}>
            <RotateCcw size={19} className="text-ink" aria-hidden="true" />Reset states
          </button>
        </>
      )}
    </Popover>
  )
}
