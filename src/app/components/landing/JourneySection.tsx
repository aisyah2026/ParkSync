import { Reveal } from '../Reveal'

const steps = [
  {
    title: 'Find your destination',
    text: 'Search for any UM building, faculty or residential college.',
    offset: 'md:mt-[8.5rem] lg:mt-[10.5rem]',
  },
  {
    title: 'Choose where to park',
    text: 'Compare free bays and get a recommended zone close to where you need to be.',
    offset: 'md:mt-[1.6rem] lg:mt-[2.1rem]',
  },
  {
    title: 'Navigate and arrive',
    text: 'Follow turn-by-turn directions to your bay, then walk the last few metres.',
    offset: 'md:mt-[4.6rem] lg:mt-[5.8rem]',
  },
]

/** Three steps set along one continuous route line. */
export function JourneySection() {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,#f6f9ff_0%,#e7effd_100%)] pt-[calc(var(--ps-section-gap)*0.6)] pb-[calc(var(--ps-section-gap)*0.7)]">
      <div className="ps-page relative">
        <Reveal>
          <h2 className="max-w-[18ch] font-heading text-title leading-[1.08] font-extrabold tracking-[-0.03em]">
            From search to parked in three steps
          </h2>
        </Reveal>

        <div className="relative mt-10 md:mt-2">
          {/* The road runs through the step markers */}
          <svg
            viewBox="0 0 1500 260"
            preserveAspectRatio="none"
            className="absolute inset-x-[-6%] top-0 hidden h-[13rem] w-[112%] md:block lg:h-[16rem]"
            fill="none"
            aria-hidden="true"
          >
            <path d="M-20 235C70 235 110 190 175 165 330 105 430 60 640 72 800 82 880 150 1070 128 1240 108 1330 40 1520 20" stroke="#fff" strokeWidth="54" vectorEffect="non-scaling-stroke" opacity="0.9" />
            <path d="M-20 235C70 235 110 190 175 165 330 105 430 60 640 72 800 82 880 150 1070 128 1240 108 1330 40 1520 20" stroke="#a9cbfa" strokeWidth="16" vectorEffect="non-scaling-stroke" opacity="0.55" />
            <path d="M-20 235C70 235 110 190 175 165 330 105 430 60 640 72 800 82 880 150 1070 128 1240 108 1330 40 1520 20" stroke="var(--ps-royal)" strokeWidth="4" vectorEffect="non-scaling-stroke" className="ps-route-dash" strokeLinecap="round" />
          </svg>
          <span className="absolute top-6 bottom-20 left-7 w-1.5 rounded-full bg-[linear-gradient(180deg,var(--ps-royal),var(--ps-rose))] opacity-40 md:hidden" aria-hidden="true" />

          <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8 lg:gap-16">
            {steps.map((step, index) => (
              <li key={step.title} className={step.offset}>
                <Reveal delay={index * 0.12} className="flex gap-6 md:block">
                  <span
                    className={`grid size-16 shrink-0 place-items-center rounded-full border-4 border-white font-heading text-2xl font-extrabold text-white shadow-float lg:size-[4.5rem] ${
                      index === 2
                        ? 'bg-[image:var(--ps-gradient-action)]'
                        : 'bg-[image:var(--ps-gradient-royal)]'
                    }`}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <div className="md:mt-6">
                    <h3 className="font-heading text-subtitle font-extrabold tracking-tight">{step.title}</h3>
                    <p className="mt-2 max-w-[21rem] text-[1.05rem] leading-relaxed text-ink">{step.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
