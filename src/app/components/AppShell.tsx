import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { BrandLogo } from './BrandLogo'

const navItems = [
  { to: '/app', label: 'App' },
  { to: '/campus', label: 'Campus' },
  { to: '/showcase', label: 'Director Mode' },
]

/**
 * Shared layout shell for all experiences: top navigation, content
 * container and footer. Keyboard accessible and responsive.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  return (
    <div className="flex min-h-screen flex-col bg-[var(--ps-surface)] font-[family-name:var(--ps-font-body)] text-[var(--ps-text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-[var(--ps-cerulean)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-[var(--ps-border)] bg-white/85 shadow-[var(--ps-shadow-sm)] backdrop-blur-md">
        <div className="mx-auto flex h-[4.25rem] max-w-7xl items-center justify-between px-4 sm:px-6">
          <BrandLogo size="sm" />
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-[var(--ps-radius-sm)] px-3 py-2 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#08678814] text-[var(--ps-cerulean)]'
                      : 'text-[var(--ps-text-secondary)] hover:text-[var(--ps-cerulean)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            className="rounded-[var(--ps-radius-sm)] p-2 text-[var(--ps-text-secondary)] hover:bg-[var(--ps-surface-alt)] sm:hidden"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {menuOpen && (
          <nav className="border-t border-[var(--ps-border)] px-4 py-2 sm:hidden" aria-label="Mobile">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `block rounded-[var(--ps-radius-sm)] px-3 py-2.5 text-sm font-semibold ${
                    isActive
                      ? 'bg-[#08678814] text-[var(--ps-cerulean)]'
                      : 'text-[var(--ps-text-secondary)] hover:bg-[var(--ps-surface-alt)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-[var(--ps-border)] bg-[#10222E] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-md">
            <BrandLogo size="sm" showSubtitle={false} light />
            <p className="mt-3 font-[family-name:var(--ps-font-heading)] text-sm font-bold text-white/90 italic">
              Find. Park. Navigate.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-white/60">
              A smart parking information system prototype for Universiti Malaya.
            </p>
          </div>
          <nav aria-label="Footer" className="text-sm">
            <p className="text-xs font-bold tracking-[0.2em] text-white/50 uppercase">Explore</p>
            <ul className="mt-3 space-y-2">
              {navItems.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="text-white/75 transition-colors hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
            <p className="text-[0.7rem] leading-relaxed text-white/50">
              Academic prototype — all parking availability, sensor events and predictions are
              simulated. Not connected to any official Universiti Malaya system; no official UM
              parking capacities, layouts or permissions are represented.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
