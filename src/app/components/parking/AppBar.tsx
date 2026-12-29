import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { ActiveMark } from '../ActiveMark'
import { BrandLogo } from '../BrandLogo'
import { navItems } from '../navItems'
import { PreferenceMenu } from './PreferenceMenu'

/** Compact version of the floating site navigation for the full-screen parking screens. */
export function AppBar({ actions }: { actions?: ReactNode }) {
  return (
    <header className="ps-panel absolute inset-x-3 top-3 z-40 flex h-[var(--ps-appbar)] items-center justify-between gap-3 rounded-full pr-2 pl-4 md:inset-x-4 md:top-4 md:pl-6">
      <BrandLogo size="sm" showSubtitle={false} />
      <nav aria-label="Primary" className="hidden lg:block">
        <ul className="flex items-center gap-8 xl:gap-11">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `flex min-h-11 min-w-11 items-center justify-center rounded-md font-semibold whitespace-nowrap transition-colors ${isActive ? 'text-royal' : 'text-navy/85 hover:text-royal'}`}
              >
                {({ isActive }) => <span className="relative block py-1">{item.label}{isActive && <ActiveMark />}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center gap-2">
        <PreferenceMenu />
        {actions}
      </div>
    </header>
  )
}
