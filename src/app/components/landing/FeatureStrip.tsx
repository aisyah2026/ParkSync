import { IconTile } from '../IconTile'

function CarIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-[62%]" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M15.2 8h17.6a5 5 0 0 1 4.7 3.3l3 8.3A6.5 6.5 0 0 1 45 26v9.5a2.5 2.5 0 0 1-2 2.4V40a2.5 2.5 0 0 1-2.5 2.5h-3A2.5 2.5 0 0 1 35 40v-2H13v2a2.5 2.5 0 0 1-2.5 2.5h-3A2.5 2.5 0 0 1 5 40v-2.1a2.5 2.5 0 0 1-2-2.4V26a6.5 6.5 0 0 1 4.5-6.4l3-8.3A5 5 0 0 1 15.2 8Zm.3 4.2a1.5 1.5 0 0 0-1.4 1l-2.2 6.3h24.2l-2.2-6.3a1.5 1.5 0 0 0-1.4-1Zm-3 19.3a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Zm23 0a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"
      />
    </svg>
  )
}

function LayersIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-[64%]" fill="currentColor">
      <path d="m24 29.5 17.5-7.3 2 .9c1.3.6 1.3 2.4 0 3L25.2 34.3a3 3 0 0 1-2.4 0L4.5 26.1c-1.3-.6-1.3-2.4 0-3l2-.9Z" opacity=".5" />
      <path d="m24 38.5 17.5-7.3 2 .9c1.3.6 1.3 2.4 0 3L25.2 43.3a3 3 0 0 1-2.4 0L4.5 35.1c-1.3-.6-1.3-2.4 0-3l2-.9Z" />
      <path d="M22.8 5.2a3 3 0 0 1 2.4 0l18.3 8.2c1.3.6 1.3 2.4 0 3l-18.3 8.2a3 3 0 0 1-2.4 0L4.5 16.4c-1.3-.6-1.3-2.4 0-3Z" />
    </svg>
  )
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-[58%]" fill="currentColor">
      <path d="M41.7 4.2 4.9 18.4c-2 .8-1.9 3.6.1 4.2l15 4.5a3 3 0 0 1 2 2l4.5 14.9c.6 2 3.4 2.1 4.2.1L44.7 7.2c.7-1.9-1.1-3.7-3-3Z" />
    </svg>
  )
}

const features = [
  {
    icon: <CarIcon />,
    title: 'Real-time Availability',
    text: 'Check parking spaces across campus instantly.',
  },
  {
    icon: <LayersIcon />,
    title: 'Smart Recommendations',
    text: 'Find the most suitable parking based on availability and distance.',
  },
  {
    icon: <ArrowIcon />,
    title: 'Campus Navigation',
    text: 'Get turn-by-turn directions to your chosen parking area.',
  },
]

export function FeatureStrip() {
  return (
    <ul className="grid gap-6 md:grid-cols-3 md:gap-0 md:divide-x md:divide-sky-soft">
      {features.map((feature) => (
        <li
          key={feature.title}
          className="flex items-center gap-4 md:flex-col md:items-start md:px-6 md:first:pl-0 md:last:pr-0 lg:flex-row lg:items-center xl:gap-5 2xl:px-10"
        >
          <IconTile>{feature.icon}</IconTile>
          <div>
            <h2 className="font-body text-[clamp(1.05rem,1.36vw,1.4rem)] leading-snug font-bold tracking-tight">
              {feature.title}
            </h2>
            <p className="mt-1 max-w-[21rem] text-[clamp(0.95rem,1.1vw,1.12rem)] leading-snug text-ink">
              {feature.text}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
