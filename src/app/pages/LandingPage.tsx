import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Radar,
  Car,
  Box,
  Clapperboard,
  Search,
  SquareParking,
  Route,
  Users,
  Leaf,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Button } from '../components/Button'
import { Badge } from '../components/Badge'
import { HeroCampusVisual } from '../components/HeroCampusVisual'

const experiences = [
  {
    to: '/app',
    icon: Car,
    eyebrow: 'Experience 1',
    title: 'Parking Application',
    description:
      'The driver-facing assistant: choose your role, search your destination and get live parking guidance.',
    cta: 'Open the app',
    featured: true,
  },
  {
    to: '/campus',
    icon: Box,
    eyebrow: 'Experience 2',
    title: 'Interactive Campus',
    description:
      'A stylised 3D view of Universiti Malaya with simulated traffic and live parking availability.',
    cta: 'Explore the campus',
    featured: false,
  },
  {
    to: '/showcase',
    icon: Clapperboard,
    eyebrow: 'Experience 3',
    title: 'Director Mode',
    description:
      'Cinematic scenes, IoT simulation controls and recording tools for the showcase video.',
    cta: 'Enter Director Mode',
    featured: false,
  },
]

const howItWorks = [
  {
    icon: Search,
    step: '01',
    title: 'Find your destination',
    description: 'Search any UM building, faculty or residential college.',
  },
  {
    icon: SquareParking,
    step: '02',
    title: 'Discover available parking',
    description: 'See live availability and get a recommended zone or bay near your destination.',
  },
  {
    icon: Route,
    step: '03',
    title: 'Navigate and arrive',
    description:
      'Follow turn-by-turn driving guidance, then walk the final metres to your destination.',
  },
]

const principles = [
  {
    icon: Users,
    title: 'Human-centricity',
    description: 'Easier, smarter and less stressful parking for every UM road user.',
  },
  {
    icon: Leaf,
    title: 'Sustainability',
    description: 'Less time circling for parking means lower fuel use and fewer emissions.',
  },
  {
    icon: ShieldCheck,
    title: 'Resilience',
    description: 'Live updates, alerts and alternative options when sensors or bays go offline.',
  },
]

export function LandingPage() {
  return (
    <AppShell>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden border-b border-[var(--ps-border)]">
        {/* Layered background washes */}
        <div
          className="pointer-events-none absolute inset-0 bg-[var(--ps-surface-alt)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -top-40 -right-32 h-[480px] w-[480px] rounded-full bg-[var(--ps-blue-green)] opacity-[0.07]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-48 -left-32 h-[420px] w-[420px] rounded-full bg-[var(--ps-bold-pink)] opacity-[0.06]"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-10 lg:py-24">
          {/* Left: copy */}
          <div className="max-w-xl">
            <p className="ps-rise ps-rise-1 inline-flex items-center gap-2 rounded-full border border-[var(--ps-border)] bg-white px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[var(--ps-cerulean)] shadow-[var(--ps-shadow-sm)]">
              <Radar size={13} aria-hidden="true" />
              Smart mobility for Universiti Malaya
            </p>

            <h1 className="ps-rise ps-rise-2 mt-6 font-[family-name:var(--ps-font-heading)] text-[2.6rem] leading-[1.05] font-extrabold tracking-tight text-[var(--ps-text-primary)] sm:text-6xl lg:text-[3.6rem]">
              Less searching.
              <br />
              <span className="text-[var(--ps-bold-pink)]">More moving.</span>
            </h1>

            <p className="ps-rise ps-rise-3 mt-5 font-[family-name:var(--ps-font-heading)] text-lg font-bold text-[var(--ps-cerulean)]">
              Find. Park. Navigate.
            </p>

            <p className="ps-rise ps-rise-4 mt-4 max-w-md text-base leading-relaxed text-[var(--ps-text-secondary)] sm:text-lg">
              ParkSync shows you live parking availability across campus, recommends the most
              suitable spot and guides you there — so your journey starts moving, not circling.
            </p>

            <div className="ps-rise ps-rise-5 mt-8 flex flex-wrap items-center gap-4">
              <Link to="/app">
                <Button size="lg" variant="accent">
                  Launch parking app <ArrowRight size={18} aria-hidden="true" />
                </Button>
              </Link>
              <Link
                to="/campus"
                className="group inline-flex items-center gap-1.5 rounded-[var(--ps-radius-md)] px-4 py-3 text-sm font-semibold text-[var(--ps-cerulean)] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ps-cerulean)]"
              >
                Explore the campus
                <ChevronRight
                  size={16}
                  className="transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <p className="mt-8 text-xs text-[var(--ps-text-muted)]">
              Simulated academic prototype — availability and sensor data are illustrative, not
              connected to official UM systems.
            </p>
          </div>

          {/* Right: campus composition */}
          <div className="ps-rise ps-rise-3 relative">
            <HeroCampusVisual />
          </div>
        </div>
      </section>

      {/* ---------- C: Simulated campus availability preview ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge tone="info">Live preview · simulated data</Badge>
            <h2 className="mt-3 font-[family-name:var(--ps-font-heading)] text-2xl font-extrabold tracking-tight text-[var(--ps-text-primary)] sm:text-3xl">
              Parking across campus, at a glance
            </h2>
          </div>
          <p className="max-w-sm text-sm text-[var(--ps-text-muted)]">
            Illustrative zone availability similar to what the app will show once the simulation
            engine is connected.
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-[var(--ps-radius-lg)] border border-[var(--ps-border)] bg-white shadow-[var(--ps-shadow-sm)]">
          <div className="hidden grid-cols-[1.6fr_1fr_1fr_auto] gap-4 border-b border-[var(--ps-border)] bg-[var(--ps-surface-alt)] px-6 py-3 text-xs font-semibold tracking-wide text-[var(--ps-text-muted)] uppercase sm:grid">
            <span>Zone</span>
            <span>Type</span>
            <span>Availability</span>
            <span className="text-right">Status</span>
          </div>
          {[
            { name: 'Faculty zone A', type: 'Faculty parking', free: 18, total: 40, status: 'Available' },
            { name: 'UM Central', type: 'Outdoor lot', free: 26, total: 60, status: 'Available' },
            { name: 'DTC loop', type: 'Roadside bays', free: 8, total: 24, status: 'Filling' },
            { name: 'KK10 bays', type: 'Residential college', free: 4, total: 30, status: 'Busy' },
          ].map((zone) => {
            const pct = Math.round((zone.free / zone.total) * 100)
            const tone =
              pct > 40 ? 'var(--ps-blue-green)' : pct > 15 ? '#F59E0B' : 'var(--ps-bold-pink)'
            return (
              <div
                key={zone.name}
                className="grid grid-cols-2 gap-4 border-b border-[var(--ps-border)] px-6 py-4 last:border-b-0 sm:grid-cols-[1.6fr_1fr_1fr_auto] sm:items-center"
              >
                <span className="text-sm font-bold text-[var(--ps-text-primary)]">{zone.name}</span>
                <span className="text-sm text-[var(--ps-text-muted)]">{zone.type}</span>
                <span className="flex items-center gap-3">
                  <span className="h-1.5 w-full max-w-[120px] overflow-hidden rounded-full bg-[var(--ps-surface-alt)]">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: tone }}
                    />
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-[var(--ps-text-secondary)]">
                    {zone.free}/{zone.total}
                  </span>
                </span>
                <span className="text-right text-xs font-semibold" style={{ color: tone }}>
                  {zone.status}
                </span>
              </div>
            )
          })}
        </div>
        <p className="mt-3 text-xs text-[var(--ps-text-muted)]">
          All zone names and numbers are placeholders for demonstration only.
        </p>
      </section>

      {/* ---------- D: Three experiences ---------- */}
      <section className="border-y border-[var(--ps-border)] bg-[var(--ps-surface-alt)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 className="font-[family-name:var(--ps-font-heading)] text-2xl font-extrabold tracking-tight text-[var(--ps-text-primary)] sm:text-3xl">
            One system, three ways in
          </h2>
          <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr_1fr]">
            {experiences.map((item) => (
              <Link key={item.to} to={item.to} className="group">
                <div
                  className={`flex h-full flex-col rounded-[var(--ps-radius-lg)] p-6 shadow-[var(--ps-shadow-sm)] transition-all duration-200 group-hover:-translate-y-1 group-hover:shadow-[var(--ps-shadow-md)] ${
                    item.featured
                      ? 'bg-[var(--ps-cerulean)] text-white'
                      : 'border border-[var(--ps-border)] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-[var(--ps-radius-md)] ${
                        item.featured ? 'bg-white/15' : 'bg-[#08678814]'
                      }`}
                    >
                      <item.icon
                        className={item.featured ? 'text-white' : 'text-[var(--ps-cerulean)]'}
                        size={22}
                        aria-hidden="true"
                      />
                    </span>
                    <span
                      className={`text-[0.65rem] font-bold tracking-[0.2em] uppercase ${
                        item.featured ? 'text-white/70' : 'text-[var(--ps-text-muted)]'
                      }`}
                    >
                      {item.eyebrow}
                    </span>
                  </div>
                  <h3
                    className={`mt-5 font-[family-name:var(--ps-font-heading)] text-lg font-bold ${
                      item.featured ? 'text-white' : 'text-[var(--ps-text-primary)]'
                    }`}
                  >
                    {item.title}
                  </h3>
                  <p
                    className={`mt-2 flex-1 text-sm leading-relaxed ${
                      item.featured ? 'text-white/85' : 'text-[var(--ps-text-muted)]'
                    }`}
                  >
                    {item.description}
                  </p>
                  <span
                    className={`mt-5 inline-flex items-center gap-1.5 text-sm font-bold ${
                      item.featured ? 'text-white' : 'text-[var(--ps-cerulean)]'
                    }`}
                  >
                    {item.cta}
                    <ArrowRight
                      size={15}
                      className="transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- E: How it works ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <h2 className="max-w-lg font-[family-name:var(--ps-font-heading)] text-2xl font-extrabold tracking-tight text-[var(--ps-text-primary)] sm:text-3xl">
          From search to parked in three steps
        </h2>

        <div className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
          {/* Connecting line */}
          <div
            className="pointer-events-none absolute top-6 right-[12%] left-[12%] hidden h-px bg-[var(--ps-border)] md:block"
            aria-hidden="true"
          />
          {howItWorks.map((step, i) => (
            <div key={step.step} className="relative flex flex-col items-start gap-4 md:pl-2">
              <div className="flex items-center gap-4">
                <span
                  className="relative z-10 inline-flex h-12 w-12 items-center justify-center rounded-full text-white shadow-[var(--ps-shadow-md)]"
                  style={{
                    backgroundColor: i === 1 ? 'var(--ps-bold-pink)' : 'var(--ps-cerulean)',
                  }}
                >
                  <step.icon size={20} aria-hidden="true" />
                </span>
                <span className="font-[family-name:var(--ps-font-heading)] text-3xl font-black text-[var(--ps-border)] select-none">
                  {step.step}
                </span>
              </div>
              <h3 className="font-[family-name:var(--ps-font-heading)] text-lg font-bold text-[var(--ps-text-primary)]">
                {step.title}
              </h3>
              <p className="max-w-xs text-sm leading-relaxed text-[var(--ps-text-muted)]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- F: Principles ---------- */}
      <section className="border-y border-[var(--ps-border)] bg-[#10222E] text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.25em] text-[var(--ps-blue-green)] uppercase">
              Why ParkSync
            </p>
            <h2 className="mt-3 font-[family-name:var(--ps-font-heading)] text-2xl font-extrabold tracking-tight sm:text-3xl">
              Designed around people, sustainability and resilience
            </h2>
          </div>
          <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {principles.map((p) => (
              <div key={p.title} className="border-l-2 border-white/15 pl-5">
                <p.icon className="text-[var(--ps-blue-green)]" size={24} aria-hidden="true" />
                <h3 className="mt-4 font-[family-name:var(--ps-font-heading)] text-lg font-bold">
                  {p.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/70">{p.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- G: Closing CTA ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 sm:py-20">
        <h2 className="mx-auto max-w-xl font-[family-name:var(--ps-font-heading)] text-2xl font-extrabold tracking-tight text-[var(--ps-text-primary)] sm:text-4xl">
          Ready to spend less time parking?
        </h2>
        <div className="mt-8">
          <Link to="/app">
            <Button size="lg" variant="accent">
              Launch parking app <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </section>
    </AppShell>
  )
}
