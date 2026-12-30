import { AppShell } from '../components/AppShell'
import { AvailabilitySection } from '../components/landing/AvailabilitySection'
import { CampusSection } from '../components/landing/CampusSection'
import { ClosingSection } from '../components/landing/ClosingSection'
import { DirectorSection } from '../components/landing/DirectorSection'
import { HeroSection } from '../components/landing/HeroSection'
import { JourneySection } from '../components/landing/JourneySection'

export function LandingPage() {
  return (
    <AppShell>
      <HeroSection />
      <AvailabilitySection />
      <CampusSection />
      <DirectorSection />
      <JourneySection />
      <ClosingSection />
    </AppShell>
  )
}
