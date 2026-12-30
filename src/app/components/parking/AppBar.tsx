import type { ReactNode } from 'react'
import { FloatingBar } from '../FloatingBar'
import { PreferenceMenu } from './PreferenceMenu'

/** The floating bar of the parking screens, with the driver's role and vehicle. */
export function AppBar({ actions }: { actions?: ReactNode }) {
  return (
    <FloatingBar>
      <PreferenceMenu />
      {actions}
    </FloatingBar>
  )
}
