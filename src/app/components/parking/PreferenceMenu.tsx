import { ChevronDown } from 'lucide-react'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'
import { roleLabel, vehicleLabel } from '../../../utils/availability'
import { Popover } from '../overlay/Popover'
import { PreferenceSwitch } from './PreferenceControls'
import { roleOptions, vehicleOptions } from './preferenceOptions'
import { VehicleIcon } from './VehicleIcons'

/** Shows who is driving what, and changes it from any screen. */
export function PreferenceMenu() {
  const { userRole, vehicleType, setUserRole, setVehicleType } = useParkSyncStore()
  return (
    <Popover
      title="Role and vehicle"
      triggerLabel={`Role and vehicle: ${roleLabel[userRole]}, ${vehicleLabel[vehicleType]}. Change`}
      triggerClassName="ps-well flex min-h-11 items-center gap-2 rounded-full px-3.5 text-[0.95rem] font-semibold text-navy transition-colors hover:border-royal"
      trigger={
        <>
          <span className="text-royal"><VehicleIcon type={vehicleType} size={20} /></span>
          <span>{roleLabel[userRole]}</span>
          <ChevronDown size={16} strokeWidth={2.6} className="text-royal" aria-hidden="true" />
        </>
      }
    >
      {() => (
        <div className="space-y-5">
          <PreferenceSwitch legend="I am a" name="menu-role" options={roleOptions} value={userRole} onChange={setUserRole} />
          <PreferenceSwitch legend="I am driving a" name="menu-vehicle" options={vehicleOptions} value={vehicleType} onChange={setVehicleType} />
          <p className="text-sm leading-relaxed text-ink">ParkSync only suggests areas that accept your role and vehicle.</p>
        </div>
      )}
    </Popover>
  )
}
