import { MapPinned } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { ComingSoon } from '../components/ComingSoon'

export function AppPlaceholderPage() {
  return (
    <AppShell>
      <ComingSoon
        eyebrow="Experience 1 · Parking Application"
        title="Your parking assistant is taking shape."
        subtitle="Role selection, destination search and live parking guidance will live here. The interface is built on the shared simulation foundation currently being established."
        accent="pink"
        icon={<MapPinned className="text-[var(--ps-bold-pink)]" size={22} aria-hidden="true" />}
        milestones={[
          { label: 'Role & vehicle selection', note: 'Part 6C' },
          { label: 'Destination search', note: 'Part 6C' },
          { label: 'Live parking guidance', note: 'Parts 6C–6D' },
        ]}
        footnote="This screen is a placeholder. No real parking data, permissions or UM geography are shown here."
      />
    </AppShell>
  )
}
