import { AppShell } from '../components/AppShell'
import { ButtonLink } from '../components/ButtonLink'
import { Cloud } from '../components/Cloud'

export function NotFoundPage() {
  return (
    <AppShell>
      <section className="ps-atmosphere relative isolate -mt-[calc(var(--ps-nav-height)+var(--ps-nav-offset)+4px)] flex min-h-[46rem] flex-col items-center justify-center overflow-hidden px-4 pt-[calc(var(--ps-nav-height)+var(--ps-nav-offset)+2rem)] pb-16 text-center">
        <div className="absolute top-[8%] left-1/2 -z-10 h-[60%] w-[60%] -translate-x-1/2 rounded-full bg-white/65 blur-[90px]" aria-hidden="true" />
        <Cloud className="top-[24%] left-[-10%] -z-10 w-[46%] opacity-85 md:left-[7%] md:w-[19%]" />
        <Cloud className="top-[38%] right-[-14%] -z-10 w-[46%] opacity-85 md:right-[6%] md:w-[18%]" offset={12} distance={-34} />
        <img src="/images/app/state-location.webp" width={1000} height={717} alt="" className="ps-art-shadow ps-rise ps-rise-1 h-auto w-72 sm:w-96" />
        <p className="ps-rise ps-rise-2 mt-4 text-lg font-semibold text-ink">Error 404</p>
        <h1 className="ps-rise ps-rise-2 mt-1 font-heading text-title leading-[1.05] font-extrabold tracking-[-0.03em] text-balance">This road leads nowhere</h1>
        <p className="ps-rise ps-rise-3 mt-4 max-w-[30rem] text-lead leading-relaxed text-ink">There is no page at this address. The link may be old, or it may have a typing mistake.</p>
        <div className="ps-rise ps-rise-4 mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/">Back to home</ButtonLink>
          <ButtonLink to="/app/map" variant="secondary">Find parking</ButtonLink>
        </div>
      </section>
    </AppShell>
  )
}
