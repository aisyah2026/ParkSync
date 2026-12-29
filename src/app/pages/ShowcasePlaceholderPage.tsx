import { Clapperboard } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { ComingSoon } from '../components/ComingSoon'

export function ShowcasePlaceholderPage() {
  return (
    <AppShell>
      <ComingSoon
        eyebrow="Experience 3 · Director Mode"
        title="The cinematic showcase is being staged."
        subtitle="Cinematic demonstration scenes, IoT simulation controls and recording tools for the ParkSync showcase video. IoT simulations arrive first, then camera scenes and controls."
        accent="bluegreen"
        icon={
          <Clapperboard className="text-[var(--ps-blue-green)]" size={22} aria-hidden="true" />
        }
        milestones={[
          { label: 'IoT sensor simulation', note: 'Part 8A' },
          { label: 'Cinematic scenes & controls', note: 'Part 8B' },
          { label: 'Visual polish', note: 'Part 8C' },
        ]}
        footnote="This screen is a placeholder. The full showcase is desktop-optimised when implemented."
      />
    </AppShell>
  )
}
