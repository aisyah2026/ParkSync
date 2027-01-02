import { ArrowRight, Info } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { BrandLogo } from '../../components/BrandLogo'
import { Cloud } from '../../components/Cloud'
import { PreferenceCards } from '../../components/parking/PreferenceControls'
import { roleOptions, vehicleOptions } from '../../components/parking/preferenceOptions'
import { useSimulationStore } from '../../../simulation/useSimulationStore'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'
import { useParkingArrivalStore } from '../../../stores/useParkingArrivalStore'
import { permits } from '../../../utils/availability'
import type { UserRole, VehicleType } from '../../../types'
import { paths } from './paths'

/** Screen 1: who is driving, and what. */
export function StartPage() {
  const navigate = useNavigate()
  const { userRole, vehicleType, setUserRole, setVehicleType } = useParkSyncStore()
  // Phase 6C §3: changing role or vehicle invalidates a journey selection the
  // new profile can no longer use (permission or vehicle compatibility), so a
  // stale eligible facility or bay never carries into the next search.
  const changeRole = (role: UserRole) => {
    setUserRole(role)
    const zoneId = useParkSyncStore.getState().parkingZoneId
    const area = useSimulationStore.getState().areas.find((a) => a.id === zoneId)
    if (area && (!permits(area.permissions, role) || !area.vehicleTypes.includes(useParkSyncStore.getState().vehicleType))) {
      useParkSyncStore.getState().setParkingZone(null)
      useParkingArrivalStore.getState().reset()
    }
  }
  const changeVehicle = (type: VehicleType) => {
    setVehicleType(type)
    const zoneId = useParkSyncStore.getState().parkingZoneId
    const area = useSimulationStore.getState().areas.find((a) => a.id === zoneId)
    if (area && (!area.vehicleTypes.includes(type) || !permits(area.permissions, useParkSyncStore.getState().userRole))) {
      useParkSyncStore.getState().setParkingZone(null)
      useParkingArrivalStore.getState().reset()
    }
  }
  return (
    <main className="ps-atmosphere relative isolate flex min-h-dvh flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute top-[-10%] left-[20%] h-[70%] w-[60%] rounded-full bg-white/60 blur-[90px]" />
        <Cloud className="top-[8%] left-[-6%] w-[46%] opacity-80 md:w-[20%]" />
        <Cloud className="top-[22%] right-[-5%] hidden w-[18%] opacity-85 md:block" offset={9} distance={-36} />
        <Cloud shape="small" className="bottom-[6%] left-[3%] hidden w-[15%] opacity-80 lg:block" offset={17} />
        <Cloud className="right-[-12%] bottom-[-3%] w-[60%] opacity-70 md:w-[24%]" offset={4} distance={-28} />
      </div>

      <header className="ps-page flex items-center pt-5 md:pt-7"><BrandLogo size="sm" /></header>

      <form
        className="mx-auto flex w-full max-w-[64rem] flex-1 flex-col justify-center px-4 py-6 md:px-8"
        onSubmit={(event) => { event.preventDefault(); navigate(paths.map) }}
      >
        <h1 className="ps-rise ps-rise-1 font-heading text-[clamp(1.9rem,4vw,3.1rem)] leading-[1.06] font-extrabold tracking-[-0.03em] text-balance md:text-center">
          Let’s find parking that fits you
        </h1>
        <div className="ps-rise ps-rise-2 mt-6 grid gap-6 md:mt-9 lg:grid-cols-[3fr_2fr] lg:gap-9">
          <PreferenceCards legend="I am a" name="role" options={roleOptions} value={userRole} onChange={changeRole} />
          <PreferenceCards legend="I am driving a" name="vehicle" options={vehicleOptions} value={vehicleType} onChange={changeVehicle} />
        </div>
        <div className="ps-rise ps-rise-3 mt-6 flex flex-col items-center gap-5 md:mt-9">
          <p className="flex max-w-[36rem] gap-3 text-[0.98rem] leading-relaxed text-ink">
            <Info size={21} className="mt-0.5 shrink-0 text-royal" aria-hidden="true" />
            Some areas are reserved for certain roles or vehicles. We use your answers to suggest only places you can park, and you can change them at any time.
          </p>
          <Button type="submit" variant="accent" size="lg" className="w-full sm:w-auto sm:min-w-[21rem]">
            Continue
            <ArrowRight size={22} strokeWidth={2.5} aria-hidden="true" />
          </Button>
        </div>
      </form>
    </main>
  )
}
