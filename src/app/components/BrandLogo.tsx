import { Link } from 'react-router-dom'
import { LogoMark } from './LogoMark'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg'
  /** Shows the full approved lockup, which includes "Universiti Malaya". */
  showSubtitle?: boolean
  /** Use on dark backgrounds. Renders the wordmark in white. */
  light?: boolean
}

const lockupHeight = { sm: 'h-11', md: 'h-12 xl:h-[3.9rem]', lg: 'h-20' } as const
const markSize = { sm: 30, md: 38, lg: 54 } as const
const wordSize = { sm: 'text-lg', md: 'text-2xl', lg: 'text-4xl' } as const

/**
 * ParkSync brand lockup. The default is the approved artwork in
 * `public/branding/logo.svg`. The compact and light forms pair the approved
 * mark with live text, because the artwork has a fixed dark wordmark.
 */
export function BrandLogo({ size = 'md', showSubtitle = true, light = false }: BrandLogoProps) {
  if (showSubtitle && !light) {
    return (
      <Link to="/" className="inline-flex shrink-0 rounded-xl" aria-label="ParkSync home">
        <img
          src="/branding/logo.svg"
          width={330}
          height={80}
          alt="ParkSync, Universiti Malaya"
          className={`w-auto ${lockupHeight[size]}`}
        />
      </Link>
    )
  }

  return (
    <Link to="/" className="inline-flex min-h-11 items-center gap-2.5 rounded-xl" aria-label="ParkSync home">
      <LogoMark size={markSize[size]} />
      <span
        className={`${wordSize[size]} font-heading leading-none font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy'}`}
      >
        ParkSync
      </span>
    </Link>
  )
}
