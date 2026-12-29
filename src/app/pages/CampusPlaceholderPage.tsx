import { Box } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { ComingSoon } from '../components/ComingSoon'

export function CampusPlaceholderPage() {
  return (
    <AppShell>
      <ComingSoon
        eyebrow="Experience 2 · Interactive Campus"
        title="A living 3D campus is on the way."
        subtitle="A stylised 3D Universiti Malaya with simulated traffic and live parking availability. The geographical foundation arrives first, then the 3D environment and interactivity."
        accent="cerulean"
        icon={<Box className="text-[var(--ps-cerulean)]" size={22} aria-hidden="true" />}
        milestones={[
          { label: 'Campus geography', note: 'Part 7A' },
          { label: '3D environment', note: 'Part 7B' },
          { label: 'Interactive campus', note: 'Part 7C' },
        ]}
        footnote="This screen is a placeholder. No campus geometry, mapping data or real geography is shown here."
      />
    </AppShell>
  )
}
