import { Navigation2, MapPin } from 'lucide-react'

function AvailabilityChip({
  label,
  count,
  tone,
  className = '',
}: {
  label: string
  count: string
  tone: 'blue' | 'pink'
  className?: string
}) {
  const accent = tone === 'pink' ? 'var(--ps-bold-pink)' : 'var(--ps-blue-green)'
  return (
    <div
      className={`pointer-events-none flex items-center gap-2.5 rounded-[var(--ps-radius-md)] bg-white/95 px-3 py-2 shadow-[var(--ps-shadow-md)] backdrop-blur ${className}`}
    >
      <span className="relative flex h-2.5 w-2.5">
        <span
          className="ps-pulse-ring absolute inline-flex h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: accent }}
        />
        <span
          className="relative inline-flex h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: accent }}
        />
      </span>
      <span className="text-xs leading-tight">
        <span className="block font-bold text-[var(--ps-text-primary)]">{count} free</span>
        <span className="block text-[0.65rem] font-medium text-[var(--ps-text-muted)]">{label}</span>
      </span>
    </div>
  )
}

/**
 * Stylised, conceptual campus-map composition for the hero.
 * Illustrative only — this does NOT depict verified Universiti Malaya
 * geography and is intended to be replaced by the real 3D campus (Part 7).
 */
export function HeroCampusVisual() {
  return (
    <div
      className="relative mx-auto w-full max-w-[560px]"
      role="img"
      aria-label="Conceptual illustration of the ParkSync app guiding a driver to available campus parking (stylised, not real campus geography)"
    >
      {/* Decorative backdrop rings */}
      <svg
        className="pointer-events-none absolute -inset-8 h-auto w-[calc(100%+4rem)] text-[var(--ps-cerulean)]/10"
        viewBox="0 0 100 100"
        aria-hidden="true"
      >
        <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="1.5 2" />
        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="0.3" />
        <circle cx="50" cy="50" r="32" fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="0.5 2.5" />
      </svg>

      {/* Map card */}
      <div className="overflow-hidden rounded-[var(--ps-radius-lg)] border border-white/60 bg-[#F2F7F9] shadow-[var(--ps-shadow-md)]">
        <svg viewBox="0 0 560 400" className="block h-auto w-full" aria-hidden="true">
          {/* Base */}
          <rect width="560" height="400" fill="#E8F0F2" />

          {/* Green areas */}
          <ellipse cx="120" cy="330" rx="130" ry="80" fill="#DCEfe0" />
          <ellipse cx="480" cy="80" rx="110" ry="70" fill="#DCEFE0" />

          {/* Roads */}
          <path d="M0 210 H560" stroke="#FFFFFF" strokeWidth="34" />
          <path d="M0 210 H560" stroke="#D9DBE0" strokeWidth="36" fill="none" opacity="0.5" />
          <path d="M270 0 V400" stroke="#FFFFFF" strokeWidth="28" />
          <path d="M60 0 L60 210" stroke="#FFFFFF" strokeWidth="18" />
          <path d="M430 210 V400" stroke="#FFFFFF" strokeWidth="18" />
          {/* Road dashes */}
          <path d="M0 210 H560" stroke="#B9BDC6" strokeWidth="1.5" strokeDasharray="10 10" />
          <path d="M270 0 V400" stroke="#B9BDC6" strokeWidth="1.5" strokeDasharray="10 10" />

          {/* Buildings (stylised, generic shapes) */}
          <g>
            <rect x="90" y="60" width="120" height="80" rx="6" fill="#086788" />
            <rect x="100" y="70" width="100" height="60" rx="4" fill="#0A7BA0" opacity="0.5" />
            <rect x="330" y="40" width="100" height="70" rx="6" fill="#07A0C3" opacity="0.85" />
            <rect x="340" y="50" width="80" height="50" rx="4" fill="#FFFFFF" opacity="0.35" />
            <rect x="320" y="250" width="90" height="70" rx="6" fill="#086788" opacity="0.9" />
            <rect x="120" y="250" width="80" height="60" rx="6" fill="#DB6C79" opacity="0.8" />
          </g>

          {/* Parking lots (car-park style rows) */}
          <g>
            <rect x="360" y="240" width="150" height="110" rx="8" fill="#F5F6F8" stroke="#C9CDD4" />
            <g stroke="#9AA0AA" strokeWidth="2">
              <line x1="375" y1="255" x2="375" y2="290" />
              <line x1="400" y1="255" x2="400" y2="290" />
              <line x1="425" y1="255" x2="425" y2="290" />
              <line x1="450" y1="255" x2="450" y2="290" />
              <line x1="375" y1="320" x2="375" y2="340" />
              <line x1="400" y1="320" x2="400" y2="340" />
              <line x1="425" y1="320" x2="425" y2="340" />
              <line x1="450" y1="320" x2="450" y2="340" />
            </g>
            {/* parked cars */}
            <rect x="380" y="262" width="18" height="26" rx="4" fill="#ED4D6E" opacity="0.85" />
            <rect x="430" y="262" width="18" height="26" rx="4" fill="#086788" opacity="0.85" />
            <rect x="405" y="322" width="18" height="16" rx="4" fill="#07A0C3" opacity="0.8" />
          </g>

          {/* Animated navigation route */}
          <path
            d="M80 360 L60 300 L60 220 L120 210 L200 210 L270 205 L270 150 L340 130"
            fill="none"
            stroke="#07A0C3"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.9"
          />
          <path
            d="M80 360 L60 300 L60 220 L120 210 L200 210 L270 205 L270 150 L340 130"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ps-route-dash"
          />

          {/* Destination marker */}
          <g transform="translate(340 118)">
            <circle r="16" fill="#ED4D6E" opacity="0.25" className="ps-pulse-ring" />
            <path
              d="M0 -22 C-12 -22 -18 -13 -18 -6 C-18 3 -8 12 0 22 C8 12 18 3 18 -6 C18 -13 12 -22 0 -22 Z"
              fill="#ED4D6E"
              stroke="#FFFFFF"
              strokeWidth="3"
            />
            <circle cy="-7" r="6" fill="#FFFFFF" />
          </g>

          {/* Origin dot */}
          <circle cx="80" cy="360" r="10" fill="#07A0C3" stroke="#FFFFFF" strokeWidth="4" />
        </svg>
      </div>

      {/* Floating UI chips */}
      <div className="ps-float absolute -top-5 -left-3 sm:-left-8">
        <AvailabilityChip label="Faculty zone A" count="18" tone="blue" />
      </div>
      <div className="ps-float-delayed absolute -bottom-4 right-2 sm:-right-6">
        <AvailabilityChip label="Roadside bays" count="6" tone="pink" />
      </div>

      {/* Navigation banner chip */}
      <div className="ps-float absolute top-1/2 -right-3 hidden translate-y-[-50%] items-center gap-2 rounded-full bg-[var(--ps-cerulean)] px-4 py-2.5 text-white shadow-[var(--ps-shadow-md)] sm:flex">
        <Navigation2 size={16} aria-hidden="true" />
        <span className="text-xs font-bold">2 min · 650 m</span>
      </div>

      {/* Destination label chip */}
      <div className="ps-float-delayed absolute -top-6 right-8 hidden items-center gap-1.5 rounded-full bg-[var(--ps-bold-pink)] px-3.5 py-2 text-white shadow-[var(--ps-shadow-md)] sm:flex">
        <MapPin size={14} aria-hidden="true" />
        <span className="text-xs font-bold">Destination</span>
      </div>
    </div>
  )
}
