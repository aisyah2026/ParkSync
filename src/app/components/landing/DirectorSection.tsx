import { Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { GlassPanel } from '../GlassPanel'
import { Reveal } from '../Reveal'

const scenarios = ['Cinematic 3D journey', 'Peak hour', 'Parking full', 'Sensor failure']

/** Widescreen still with the copy and scenario list laid over it as glass. */
export function DirectorSection() {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,#eaf1fd_0%,#f6f9ff_100%)] pb-[var(--ps-section-gap)] lg:pb-[calc(var(--ps-section-gap)+3rem)]">
      <svg
        viewBox="0 0 1672 500"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-3/5 w-full"
        aria-hidden="true"
      >
        <path d="M0 240C260 90 520 330 860 250S1430 20 1672 120V500H0Z" fill="#cfe0fb" opacity="0.6" />
        <path d="M0 360C300 230 640 430 980 340S1480 190 1672 250V500H0Z" fill="#fff" opacity="0.7" />
      </svg>

      <Reveal className="ps-page relative">
        <div className="relative">
          <div className="overflow-hidden rounded-card border-[6px] border-white/85 shadow-lift sm:rounded-panel sm:border-[10px]">
            <img
              src="/images/landing/director-scene.webp"
              srcSet="/images/landing/director-scene-900.webp 900w, /images/landing/director-scene.webp 1760w"
              sizes="92vw"
              width={1760}
              height={990}
              loading="lazy"
              alt="Evening view behind a blue car on a campus road towards FSKTM. A glowing route line leads the way."
              className="aspect-[4/3] w-full object-cover object-[50%_12%] sm:aspect-video lg:aspect-[2/1]"
            />
          </div>

          <Link
            to="/showcase"
            aria-label="Open Director Mode"
            className="group absolute top-[22%] left-1/2 -translate-1/2 rounded-full sm:top-[32%] lg:top-[42%] lg:left-[62%]"
          >
            <span className="ps-glass grid size-20 place-items-center rounded-full text-royal transition-transform duration-500 ease-[var(--ps-ease-out)] group-hover:scale-110 lg:size-28">
              <Play className="ml-1.5 size-8 lg:size-11" fill="currentColor" aria-hidden="true" />
            </span>
          </Link>

          <GlassPanel className="relative z-10 mx-3 -mt-14 p-6 sm:mx-8 sm:p-9 lg:absolute lg:bottom-[-3.5rem] lg:left-[4%] lg:mx-0 lg:mt-0 lg:w-[23rem] lg:rounded-panel lg:p-8 xl:w-[30rem] xl:p-11">
            <h2 className="font-heading text-title leading-[1.08] font-extrabold tracking-[-0.03em]">
              Direct the whole system
            </h2>
            <p className="mt-4 text-lead leading-relaxed text-ink">
              Director Mode stages the campus like a film set. Choose a scenario, move the camera and
              show how ParkSync responds.
            </p>
            <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 lg:max-xl:text-sm lg:max-xl:gap-x-3 font-semibold">
              {scenarios.map((scenario, index) => (
                <li key={scenario} className="flex items-center gap-2.5">
                  <span
                    className={`size-2.5 shrink-0 rounded-full ${index < 2 ? 'bg-royal' : 'bg-rose'}`}
                    aria-hidden="true"
                  />
                  {scenario}
                </li>
              ))}
            </ul>
          </GlassPanel>
        </div>
      </Reveal>
    </section>
  )
}
