import { Ban, CircleHelp } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '../../components/Button'
import { NoticeDialog } from '../../components/overlay/NoticeDialog'
import { AlternativesComparison } from '../../components/parking/AlternativesComparison'
import { destinations, findDestination, useParkingOption, useParkingOptions, DEMO_NOW } from '../../../hooks/useParkingData'
import { useDesignPreviewStore, type AreaChange } from '../../../stores/useDesignPreviewStore'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'
import { formatClock } from '../../../utils/availability'
import { paths } from './paths'

/** Shows the parking-full or unverified notice. The destination never changes and nothing is switched for the driver. */
export function AreaChangeNotice() {
  const notice = useDesignPreviewStore((state) => state.notice)
  return notice ? <Notice key={`${notice.areaId}-${notice.change}`} {...notice} /> : null
}

function Notice({ areaId, change }: { areaId: string; change: AreaChange }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const close = useDesignPreviewStore((state) => state.closeNotice)
  const storedDestination = useParkSyncStore((state) => state.destinationId)
  const setParkingBay = useParkSyncStore((state) => state.setParkingBay)
  const destination = findDestination(storedDestination ?? undefined) ?? destinations[0]!
  const current = useParkingOption(destination.id, areaId)
  const { open } = useParkingOptions(destination.id)
  const [choice, setChoice] = useState<string | null>(null)
  if (!current) return null

  const alternatives = open.filter((option) => option.area.id !== areaId).slice(0, 3)
  const chosen = alternatives.find((option) => option.area.id === choice)
  const full = change === 'full'
  const { area } = current

  return (
    <NoticeDialog
      title={full ? `${area.name} is now full` : `We can’t confirm spaces at ${area.name}`}
      icon={full ? <Ban size={28} strokeWidth={2.5} /> : <CircleHelp size={28} strokeWidth={2.5} />}
      tone={full ? 'danger' : 'unverified'}
      onClose={close}
      description={
        full ? (
          <p>The last free space was just taken. You are still going to {destination.name}.</p>
        ) : (
          <>
            <p>Updates from this area have stopped, so free spaces there may already be taken.</p>
            <p className="mt-2 font-semibold text-navy">Last confirmed at {formatClock(DEMO_NOW - area.updatedMinutesAgo)}, {area.updatedMinutesAgo} minutes ago</p>
          </>
        )
      }
      footer={
        <>
          {alternatives.length > 0 && (
            <Button
              variant="accent"
              disabled={!chosen}
              className="sm:flex-1"
              onClick={() => {
                if (!chosen) return
                close()
                setParkingBay(null)
                navigate(paths.details(destination.id, chosen.area.id))
              }}
            >
              {chosen ? 'Use this area' : 'Choose an area'}
            </Button>
          )}
          <Button variant="secondary" onClick={() => { close(); navigate(paths.map) }}>Back to the map</Button>
        </>
      }
    >
      {alternatives.length > 0 ? (
        <AlternativesComparison options={alternatives} value={choice} onChange={setChoice} currentWalkMetres={current.walkMetres} />
      ) : (
        <p className="rounded-3xl bg-white p-5 leading-relaxed text-ink">No other area near {destination.shortName} has verified space for your role and vehicle right now.</p>
      )}
      <button type="button" onClick={close} className="mt-3 min-h-11 w-full rounded-full font-semibold text-royal-deep hover:bg-white">
        {pathname.endsWith('/drive') ? `Keep driving to ${area.name}` : `Keep ${area.name}`}
      </button>
    </NoticeDialog>
  )
}
