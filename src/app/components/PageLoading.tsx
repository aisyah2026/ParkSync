import { LoadingState } from './LoadingState'

/** Full-screen wait while a page downloads. It fades in late, so a fast load shows only the sky. */
export function PageLoading({ label }: { label: string }) {
  return (
    <main className="ps-atmosphere grid h-dvh place-items-center font-body text-navy" aria-busy="true">
      <div className="ps-fade-in [animation-delay:350ms]"><LoadingState label={label} /></div>
    </main>
  )
}
