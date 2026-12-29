import { Link } from 'react-router-dom'
import { LogoMark } from './LogoMark'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg'
  showSubtitle?: boolean
  /** Use on dark backgrounds — renders the wordmark in white. */
  light?: boolean
}

/**
 * ParkSync brand lockup using the road-inspired "P" mark (LogoMark
 * component / `public/branding/logo.svg`). Replaceable via LogoMark.
 */
export function BrandLogo({ size = 'md', showSubtitle = true, light = false }: BrandLogoProps) {
  const markSize = size === 'lg' ? 52 : size === 'sm' ? 28 : 36
  const titleSize = size === 'lg' ? 'text-4xl' : size === 'sm' ? 'text-lg' : 'text-2xl'
  const subtitleSize = size === 'lg' ? 'text-sm' : 'text-[0.65rem]'

  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="ParkSync home">
      <LogoMark size={markSize} />
      <span className="flex flex-col">
        <span
          className={`${titleSize} leading-none font-extrabold tracking-tight ${
            light ? 'text-white' : 'text-[#1B3A5C]'
          }`}
        >
          Park<span className="text-[var(--ps-bold-pink)]">Sync</span>
        </span>
        {showSubtitle && (
          <span
            className={`${subtitleSize} mt-1 font-semibold tracking-[0.3em] text-[var(--ps-text-muted)] uppercase`}
          >
            Universiti Malaya
          </span>
        )}
      </span>
    </Link>
  )
}
