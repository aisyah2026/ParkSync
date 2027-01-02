import { ButtonLink } from '../ButtonLink'
import { Cloud } from '../Cloud'
import { MapPin } from '../MapPin'
import { Reveal } from '../Reveal'
import { MapCredit } from '../../../campus/MapCredit'
import { DIORAMA_PINS } from './heroGeometry'

const destinations = [
  'UM Chancellery',
  'Dewan Tunku Canselor',
  'UM Central',
  'Faculty of Computer Science and Information Technology',
  'Kolej Kediaman Kesepuluh',
  'Kolej Kediaman Kedua',
  'Pusat Perubatan Universiti Malaya (PPUM)',
  'UM Sports Centre',
  'Faculty of Law',
]

/** The campus floats above a cloud bank, with the copy set into the sky beside it. */
export function CampusSection() {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,var(--ps-powder)_0%,#c9dcfa_52%,#eaf1fd_100%)] pb-[var(--ps-section-gap)]">
      <div className="absolute top-[12%] right-[8%] h-[55%] w-[55%] rounded-full bg-white/50 blur-[100px]" aria-hidden="true" />
      <Cloud shape="small" className="top-[7%] left-[44%] hidden w-[9%] opacity-80 lg:block" offset={14} />

      <div className="ps-page relative">
        <div className="relative lg:min-h-[clamp(33rem,48vw,52rem)]">
          <Reveal className="relative z-10 max-w-[27rem] pt-8 lg:max-w-[19rem] lg:pt-[5vw] xl:max-w-[26rem] 2xl:max-w-[31rem]">
            <h2 className="font-heading text-title leading-[1.08] font-extrabold tracking-[-0.03em]">
              Explore the campus in miniature
            </h2>
            <p className="mt-5 text-lead leading-relaxed text-ink">
              The Interactive Campus turns Universiti Malaya into a 3D model you can fly around, with
              traffic and parking simulated on every street.
            </p>
            <ButtonLink to="/campus" variant="secondary" arrow className="mt-8">
              Explore the campus
            </ButtonLink>
          </Reveal>

          <Reveal
            delay={0.1}
            className="relative mx-[-6%] mt-8 lg:absolute lg:top-[-1vw] lg:right-[-6%] lg:mx-0 lg:mt-0 lg:w-[76%]"
          >
            <div className="ps-float relative">
              <img
                src="/images/landing/campus-diorama.webp"
                srcSet="/images/landing/campus-diorama-1000.webp 1000w, /images/landing/campus-diorama.webp 2000w"
                sizes="(min-width: 64rem) 70vw, 110vw"
                width={2000}
                height={1300}
                loading="lazy"
                alt="Floating miniature of FSKTM at Universiti Malaya, with its red roofs, the trees around it and the car park of Faculty zone A."
                className="h-auto w-full drop-shadow-[0_46px_40px_rgb(74_112_178/0.26)]"
              />
              <MapPin kind="parking" {...DIORAMA_PINS.parking} width={6.5} offset={0.6} />
              <MapPin kind="destination" {...DIORAMA_PINS.destination} width={8} offset={2} />
            </div>
          </Reveal>
          <Cloud className="right-[-8%] bottom-[-3%] w-[52%] lg:w-[33%]" offset={3} distance={-40} />
          <Cloud className="bottom-[-5%] left-[16%] w-[46%] opacity-95 lg:w-[30%]" offset={18} />
        </div>

        <Reveal className="relative z-10 mt-14 lg:mt-12">
          <h3 className="text-base font-bold">Destinations on the campus</h3>
          <ul className="mt-3 flex flex-wrap gap-x-7 gap-y-2 text-[1.05rem] text-ink">
            {destinations.map((name) => (
              <li key={name} className="flex items-center gap-2.5">
                <span className="size-2 rounded-full bg-rose" aria-hidden="true" />
                {name}
              </li>
            ))}
          </ul>
          <p className="mt-4 max-w-[70ch] text-sm text-ink-muted">
            The campus is geographically informed, stylised and illustrative. Parking data is simulated, and
            routes are not GPS directions. <MapCredit />
          </p>
        </Reveal>
      </div>
    </section>
  )
}
