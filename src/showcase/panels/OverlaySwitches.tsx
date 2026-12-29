import { needsDisclosure, overlayOptions } from '../data/overlayOptions'
import { useShowcaseStore } from '../useShowcaseStore'
import { Toggle } from './controls'

/** One switch for each overlay, shared by the Overlays drawer and the recording menu. */
export function OverlaySwitches() {
  const overlays = useShowcaseStore((state) => state.overlays)
  const setOverlays = useShowcaseStore((state) => state.setOverlays)
  const locked = needsDisclosure(overlays)
  return overlayOptions.map(({ id, label, note }) => {
    const required = id === 'disclosure' && locked
    return (
      <Toggle
        key={id}
        label={label}
        note={required ? 'Always on while simulated information is shown' : note}
        checked={required || overlays[id]}
        disabled={required}
        onChange={(on) => setOverlays({ [id]: on })}
      />
    )
  })
}
