import { Ban, CircleCheck, CircleHelp, Car, Map as MapIcon, Footprints } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/Button'
import { NoticeDialog } from '../components/overlay/NoticeDialog'
import { AlternativesComparison } from '../components/parking/AlternativesComparison'
import { useNotificationStore } from '../../stores/useNotificationStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { useParkingOptions } from '../../hooks/useParkingData'
import { paths } from '../pages/parking/paths'

const icons = {
  'bay-taken': <Car size={28} strokeWidth={2.5} />,
  'facility-full': <Ban size={28} strokeWidth={2.5} />,
  'facility-unverified': <CircleHelp size={28} strokeWidth={2.5} />,
  'facility-verified': <CircleCheck size={28} strokeWidth={2.5} />,
} as const

const tones = {
  'bay-taken': 'danger',
  'facility-full': 'danger',
  'facility-unverified': 'unverified',
  'facility-verified': 'unverified' as const,
} as const

/**
 * Renders the active journey notification (Phase 6C §8). Every notice explains
 * what changed, names the affected facility or bay, offers verified
 * alternatives, and lets the driver decide — nothing is redirected
 * automatically, and identical notices never repeat.
 */
export function JourneyNotifications() {
  const navigate = useNavigate()
  const active = useNotificationStore((state) => state.active)
  const dismiss = useNotificationStore((state) => state.dismiss)
  const destinationId = useParkSyncStore((state) => state.destinationId)
  const setParkingBay = useParkSyncStore((state) => state.setParkingBay)
  const { open } = useParkingOptions(destinationId ?? undefined)
  const [choice, setChoice] = useState<string | null>(null)
  if (!active) return null

  const alternatives = open.filter((option) => option.area.id !== active.areaId).slice(0, 3)
  const chosen = alternatives.find((option) => option.area.id === choice)
  const showAlternatives = active.kind !== 'facility-verified' && active.kind !== 'bay-taken'
  const close = () => { setChoice(null); dismiss() }
  const goDetails = (areaId: string) => {
    close()
    if (destinationId) setParkingBay(null)
    navigate(paths.details(destinationId ?? '', areaId))
  }

  return (
    <NoticeDialog
      title={active.title}
      icon={icons[active.kind]}
      tone={tones[active.kind]}
      onClose={close}
      description={<p>{active.body}</p>}
      footer={
        <>
          {showAlternatives && alternatives.length > 0 && (
            <Button
              variant="accent"
              disabled={!chosen}
              className="sm:flex-1"
              onClick={() => chosen && goDetails(chosen.area.id)}
            >
              {chosen ? `Use ${chosen.area.name}` : 'Choose an area'}
            </Button>
          )}
          {active.kind === 'bay-taken' && (
            <Button variant="accent" className="sm:flex-1" onClick={() => { close(); navigate(paths.bays(destinationId ?? '', active.areaId)) }}>
              Choose another bay
            </Button>
          )}
          <Button variant="secondary" onClick={() => { close(); navigate(paths.map) }}>
            <MapIcon size={19} aria-hidden="true" />Back to the map
          </Button>
        </>
      }
    >
      {showAlternatives && alternatives.length > 0 ? (
        <AlternativesComparison options={alternatives} value={choice} onChange={setChoice} currentWalkMetres={0} />
      ) : active.kind === 'bay-taken' ? (
        <p className="rounded-3xl bg-white p-5 leading-relaxed text-ink">Bays can’t be reserved — your chosen bay was free when you picked it, and another driver has now taken it.</p>
      ) : showAlternatives ? (
        <p className="rounded-3xl bg-white p-5 leading-relaxed text-ink">No other area near your destination has verified space for your role and vehicle right now.</p>
      ) : (
        <p className="rounded-3xl bg-white p-5 leading-relaxed text-ink flex items-center gap-3"><Footprints size={20} className="shrink-0 text-royal" aria-hidden="true" />Keep going — your route and choices are unchanged.</p>
      )}
      <button type="button" onClick={close} className="mt-3 min-h-11 w-full rounded-full font-semibold text-royal-deep hover:bg-white">
        Continue where I am
      </button>
    </NoticeDialog>
  )
}
