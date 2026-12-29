import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'

export function NotFoundPage() {
  return (
    <AppShell>
      <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-24 text-center sm:px-6">
        <p className="font-[family-name:var(--ps-font-heading)] text-6xl font-black text-[var(--ps-cerulean)]">
          404
        </p>
        <h1 className="mt-4 font-[family-name:var(--ps-font-heading)] text-2xl font-bold text-[var(--ps-text-primary)]">
          Page not found
        </h1>
        <p className="mt-2 max-w-md text-sm text-[var(--ps-text-muted)]">
          The page you are looking for does not exist in the ParkSync prototype.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-center justify-center rounded-[var(--ps-radius-md)] bg-[var(--ps-cerulean)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#075b77] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ps-cerulean)]"
        >
          Back to home
        </Link>
      </div>
    </AppShell>
  )
}
