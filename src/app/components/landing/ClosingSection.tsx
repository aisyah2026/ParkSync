import { ButtonLink } from '../ButtonLink'
import { Cloud } from '../Cloud'
import { Reveal } from '../Reveal'

const principles = [
  {
    title: 'Built around people',
    text: 'Parking that is easier and less stressful for every UM road user.',
  },
  {
    title: 'Lighter on the campus',
    text: 'Less time circling for a bay means less fuel burned and fewer emissions.',
  },
  {
    title: 'Ready for the unexpected',
    text: 'Alerts and alternatives when a sensor goes quiet or a car park fills up.',
  },
]

/** Principles and the final action, set in the sky above the campus skyline. */
export function ClosingSection() {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,#e7effd_0%,#c4d9fa_58%,#e9f0fd_90%,var(--ps-white)_100%)] pt-[calc(var(--ps-section-gap)*0.7)]">
      <Cloud className="top-[7%] right-[-4%] hidden w-[22%] opacity-80 lg:block" offset={7} distance={-40} />
      <Cloud shape="small" className="bottom-[17%] left-[-6%] w-[30%] opacity-85 lg:top-[44%] lg:bottom-auto lg:w-[14%]" offset={19} />
      <Cloud className="top-[52%] right-[12%] hidden w-[13%] opacity-80 lg:block" offset={25} distance={-28} />

      <div className="ps-page relative">
        <Reveal className="mx-auto max-w-[50rem] text-center">
          <h2 className="font-heading text-title leading-[1.08] font-extrabold tracking-[-0.03em] text-balance">
            A smarter campus for a connected UM
          </h2>
        </Reveal>
        <div className="mx-auto mt-10 grid max-w-[74rem] gap-8 md:grid-cols-3 md:gap-12">
          {principles.map((principle, index) => (
            <Reveal key={principle.title} delay={index * 0.1} className="text-center">
              <h3 className="font-heading text-subtitle font-extrabold tracking-tight">{principle.title}</h3>
              <p className="mx-auto mt-2 max-w-[21rem] text-[1.05rem] leading-relaxed text-ink">{principle.text}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-11 flex justify-center">
          <ButtonLink to="/app/start" variant="accent" size="lg" arrow>
            Find your parking space
          </ButtonLink>
        </Reveal>
      </div>

      <img
        src="/images/landing/campus-skyline.webp"
        srcSet="/images/landing/campus-skyline-1200.webp 1200w, /images/landing/campus-skyline.webp 2400w"
        sizes="(min-width: 48rem) 100vw, 200vw"
        width={2400}
        height={720}
        loading="lazy"
        alt=""
        className="ps-fade-base relative mt-8 -mb-[5%] md:-mb-[2%] h-auto w-[210%] max-w-none -translate-x-[24%] md:mt-2 md:w-full md:translate-x-0"
      />
    </section>
  )
}
