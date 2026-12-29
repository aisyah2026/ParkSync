import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, Search, SlidersHorizontal, X } from 'lucide-react'
import { ActiveMark } from './ActiveMark'
import { BrandLogo } from './BrandLogo'
import { navItems } from './navItems'

/**
 * Shared layout shell for all experiences: floating navigation, content
 * container and footer. Keyboard accessible and responsive.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  // The menu remembers the page it was opened on, so going anywhere else closes it.
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const menuOpen = menuPath === pathname
  const menuButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuPath(null)
      menuButton.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  return (
    <div className="flex min-h-screen flex-col bg-[var(--ps-surface-alt)] font-body text-navy">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-royal-deep focus:px-5 focus:py-3 focus:text-white"
      >
        Skip to main content
      </a>

      <header className="pointer-events-none sticky top-0 z-40 pt-[var(--ps-nav-offset)]">
        <div className="ps-page">
          <div className="ps-glass pointer-events-auto rounded-[calc(var(--ps-nav-height)/2)]">
            <div className="flex h-[var(--ps-nav-height)] items-center justify-between gap-4 pr-3 pl-5 sm:pl-8 xl:pr-6 xl:pl-12">
              <div className="flex items-center gap-8">
                <BrandLogo />
                <span className="hidden h-10 w-px bg-sky-soft xl:block" aria-hidden="true" />
              </div>

              <div className="hidden items-center gap-[clamp(1.5rem,3vw,3.25rem)] md:flex">
                <nav aria-label="Primary">
                  <ul className="flex items-center gap-[clamp(1.4rem,3.2vw,3.4rem)]">
                    {navItems.map((item) => (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          end={item.to === '/'}
                          className={({ isActive }) =>
                            `relative block rounded-md py-1 text-[clamp(0.95rem,1.15vw,1.2rem)] font-semibold whitespace-nowrap transition-colors duration-200 ${
                              isActive ? 'text-royal' : 'text-navy/85 hover:text-royal'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {item.label}
                              {isActive && <ActiveMark />}
                            </>
                          )}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </nav>
                <Link
                  to="/app/map"
                  className="ps-well group hidden h-12 items-center gap-3 rounded-full px-4 text-[0.95rem] text-ink transition-colors hover:border-royal hover:text-navy lg:flex xl:w-[16.5rem]"
                  aria-label="Find parking in the app"
                >
                  <Search size={22} strokeWidth={2.6} className="text-royal" aria-hidden="true" />
                  <span className="hidden flex-1 xl:block">Find parking</span>
                  <SlidersHorizontal
                    size={20}
                    strokeWidth={2.4}
                    className="hidden text-royal xl:block"
                    aria-hidden="true"
                  />
                </Link>
              </div>

              <button
                ref={menuButton}
                type="button"
                className="ps-tile grid size-11 place-items-center rounded-full text-navy md:hidden"
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                onClick={() => setMenuPath(menuOpen ? null : pathname)}
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>

            {menuOpen && (
              <nav id="mobile-menu" className="px-4 pb-4 md:hidden" aria-label="Mobile">
                <ul className="space-y-1 border-t border-line pt-3">
                  {navItems.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => setMenuPath(null)}
                        className={({ isActive }) =>
                          `block rounded-2xl px-4 py-3 text-base font-semibold ${
                            isActive
                              ? 'bg-[var(--ps-tint-royal)] text-royal-deep'
                              : 'text-navy hover:bg-white/70'
                          }`
                        }
                      >
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="bg-[linear-gradient(180deg,var(--ps-white)_0%,var(--ps-powder)_100%)]">
        <div className="ps-page flex flex-col gap-8 pt-12 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <BrandLogo size="lg" />
            <p className="mt-4 text-lg font-semibold text-navy italic">Find. Park. Navigate.</p>
          </div>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-8 gap-y-2">
              {navItems.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="inline-block rounded-md py-2 font-semibold text-ink transition-colors hover:text-royal-deep"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="ps-page pb-10">
          <p className="max-w-[85ch] text-sm leading-relaxed text-ink-muted">
            ParkSync is an academic prototype. All parking availability, sensor events and
            predictions are simulated. It is not connected to any official Universiti Malaya system,
            and it does not show official parking capacities, layouts or permissions.
          </p>
        </div>
      </footer>
    </div>
  )
}
