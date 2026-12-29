import type { PointerEvent } from 'react'
import { LocateFixed, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ButtonLink } from '../ButtonLink'
import { Cloud } from '../Cloud'
import { FeatureStrip } from './FeatureStrip'
import { HeroIllustration } from './HeroIllustration'

/** Sets the pointer position, from -1 to 1, for the `ps-parallax` layers. */
function trackPointer(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const { style } = event.currentTarget
  style.setProperty('--ps-px', ((event.clientX / window.innerWidth) * 2 - 1).toFixed(3))
  style.setProperty('--ps-py', ((event.clientY / window.innerHeight) * 2 - 1).toFixed(3))
}

/** Organic hills and ribbons behind the hero. */
function HeroBackdrop() {
  return (
    <div className="ps-atmosphere absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute top-[4%] left-[30%] h-[70%] w-[62%] rounded-full bg-white/55 blur-[90px]" />
      <svg
        viewBox="0 0 1672 941"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 top-0 h-[calc(100%+2px)] w-full"
      >
        <defs>
          <linearGradient id="ribbon-r" x1="1" y1="0" x2="0.1" y2="1">
            <stop offset="0" stopColor="#a5c8fb" />
            <stop offset="1" stopColor="#cfe0fc" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="ribbon-l" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c9ddfd" />
            <stop offset="1" stopColor="#e2ecfe" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
            <stop offset="1" stopColor="#f5f8fe" />
          </linearGradient>
        </defs>
        <path d="M0 682C70 690 128 742 150 800L0 860Z" fill="url(#ribbon-l)" />
        <path d="M0 737C36 748 66 776 80 806L0 850Z" fill="#a9c9fb" />
        <path
          d="M1100 800C1290 760 1390 760 1490 676 1560 618 1620 596 1672 588V941H1100Z"
          fill="#fff"
          opacity="0.3"
        />
        <path
          d="M1360 800C1430 690 1540 640 1672 652V800Z"
          fill="url(#ribbon-r)"
        />
        <path
          d="M0 832C170 742 420 742 700 790 960 834 1230 806 1420 764 1530 738 1610 728 1672 736V941H0Z"
          fill="url(#hill)"
        />
        <path
          d="M1150 790C1330 745 1420 745 1500 672 1568 612 1625 596 1672 590"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          opacity="0.8"
        />
        <g fill="#fff" opacity="0.5">
          <circle cx="707" cy="214" r="18" />
          <circle cx="666" cy="462" r="20" />
          <circle cx="1610" cy="500" r="21" />
          <circle cx="1168" cy="700" r="7" />
          <circle cx="1593" cy="312" r="6" />
        </g>
        <circle cx="1364" cy="165" r="14" fill="#c3d8fa" opacity="0.7" />
      </svg>
      <Cloud className="top-[15%] right-[3%] hidden w-[13.5%] opacity-90 lg:block" distance={-46} />
      <Cloud shape="small" className="top-[37%] left-[39.5%] hidden w-[8.5%] opacity-80 lg:block" offset={9} />
      <Cloud shape="small" className="top-[68%] left-[42%] hidden w-[7%] opacity-80 lg:block" offset={16} distance={26} />
      <Cloud className="right-[13%] bottom-[25%] hidden w-[8.5%] opacity-75 lg:block" offset={21} distance={-30} />
      <Cloud className="top-[47%] right-[-16%] w-[40%] opacity-80 lg:hidden" offset={4} distance={-24} />
    </div>
  )
}

export function HeroSection() {
  return (
    <section
      onPointerMove={trackPointer}
      className="relative isolate -mt-[calc(var(--ps-nav-height)+var(--ps-nav-offset)+4px)] overflow-hidden pt-[calc(var(--ps-nav-height)+var(--ps-nav-offset)+4px)]"
    >
      <HeroBackdrop />

      <div className="ps-page relative">
        <div className="grid items-center lg:grid-cols-[minmax(0,37fr)_minmax(0,63fr)]">
          <div className="relative z-10 pt-12 lg:pt-6 lg:pl-[clamp(0rem,1.6vw,1.75rem)]">
            <p className="ps-rise ps-rise-1 ps-well inline-flex items-center gap-2.5 rounded-full py-2 pr-5 pl-3 text-sm font-semibold text-royal-deep">
              <LocateFixed size={22} strokeWidth={2.4} className="text-rose" aria-hidden="true" />
              UM smart mobility prototype
            </p>

            <h1 className="ps-rise ps-rise-2 mt-6 font-heading text-display leading-[1.02] font-extrabold tracking-[-0.035em] text-navy lg:whitespace-nowrap">
              Smart <span className="ps-ink-gradient">Campus</span>
              <br />
              Parking
            </h1>

            <p className="ps-rise ps-rise-3 mt-4 text-[clamp(1.5rem,2.2vw,2.3rem)] font-semibold tracking-[-0.02em] text-navy italic">
              Find. Park. Navigate.
            </p>
            <svg
              viewBox="0 0 190 20"
              className="ps-rise ps-rise-3 mt-1 ml-2 w-[clamp(8rem,11.5vw,12rem)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="swoosh">
                  <stop offset="0" stopColor="var(--ps-rose)" />
                  <stop offset="0.5" stopColor="#6f8fe8" />
                  <stop offset="1" stopColor="#8fb6f5" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M2 14.5C60 .5 130 .5 189 9 130 5 66 7 5 19 1 19.5-1 15.5 2 14.5Z" fill="url(#swoosh)" />
            </svg>

            <p className="ps-rise ps-rise-4 mt-6 max-w-[33rem] text-lead lg:max-w-[min(33rem,33vw)] leading-[1.45] text-ink">
              A smart parking solution for Universiti Malaya. Check real-time availability, get the
              best parking recommendations and navigate to your destination with ease.
            </p>

            <div className="ps-rise ps-rise-5 mt-8 flex flex-wrap items-center gap-x-4 gap-y-4 lg:max-xl:gap-x-2.5 xl:gap-x-6">
              <ButtonLink to="/app/start" variant="accent" size="lg" arrow className="w-full max-w-[24.5rem] sm:w-auto sm:min-w-[21rem] lg:max-xl:min-h-14 lg:max-xl:min-w-0 lg:max-xl:gap-1 lg:max-xl:pr-1.5 lg:max-xl:pl-4 lg:max-xl:text-[0.95rem]">
                Find your parking space
              </ButtonLink>
              <Link
                to="/showcase"
                title="See the demo"
                className="group flex items-center gap-3 rounded-full font-semibold text-navy"
              >
                <span className="ps-glass grid size-16 lg:max-xl:size-14 place-items-center rounded-full text-royal transition-transform duration-300 group-hover:scale-105">
                  <Play size={26} fill="currentColor" className="ml-1" aria-hidden="true" />
                </span>
                <span className="lg:sr-only">
                  See the demo
                </span>
              </Link>
            </div>
          </div>

          <div className="ps-rise ps-rise-3 relative mx-[-3%] mt-20 sm:mt-14 lg:mx-0 lg:mt-[clamp(1rem,3vw,3.2rem)] lg:mr-[-1%]">
            <HeroIllustration />
          </div>
        </div>

        <div className="ps-rise ps-rise-5 relative z-10 pt-12 pb-10 lg:pt-[clamp(0.5rem,1.4vw,1.5rem)] lg:pl-[clamp(0rem,2.2vw,2.4rem)]">
          <FeatureStrip />
        </div>
      </div>
    </section>
  )
}
