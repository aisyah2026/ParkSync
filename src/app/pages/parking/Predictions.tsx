import { CircleHelp } from 'lucide-react'
import { ArrivalForecastChart } from '../../components/parking/charts/ArrivalForecastChart'
import { TypicalDayChart } from '../../components/parking/charts/TypicalDayChart'
import { DEMO_NOW } from '../../../hooks/useParkingData'
import type { ParkingOption } from '../../../types/parkingView'
import { availabilityLevel } from '../../../utils/availability'

/** Loaded on demand, because the chart library is large. */
export default function Predictions({ option }: { option: ParkingOption }) {
  const { area, driveMinutes } = option
  return (
    <>
      {availabilityLevel(area) === 'unverified' ? (
        <section className="flex flex-col">
          <h2 className="font-heading text-[1.05rem] font-extrabold tracking-tight">When you arrive</h2>
          <p className="mt-2 flex gap-3 rounded-2xl bg-[var(--ps-tint-unverified)] p-4 text-[0.95rem] leading-relaxed text-[var(--ps-unverified-text)]">
            <CircleHelp size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            No prediction. It needs a verified reading to start from, and this area has not sent one recently.
          </p>
        </section>
      ) : (
        <ArrivalForecastChart data={area.forecast} total={area.totalBays} now={DEMO_NOW} arrivalMinutes={driveMinutes} />
      )}
      <TypicalDayChart data={area.typicalDay} now={DEMO_NOW} />
    </>
  )
}
