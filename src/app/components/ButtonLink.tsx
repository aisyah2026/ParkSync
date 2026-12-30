import { ArrowRight } from 'lucide-react'
import { Link, type LinkProps } from 'react-router-dom'
import { buttonClasses, type ButtonSize, type ButtonVariant } from './buttonStyles'

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Adds the circled arrow from the approved primary action. */
  arrow?: boolean
}

/** A route link styled as a button. */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  arrow = false,
  className = '',
  children,
  ...rest
}: ButtonLinkProps) {
  const pad = arrow ? (size === 'lg' ? 'justify-between pr-2.5 pl-6 whitespace-nowrap sm:pr-3.5 sm:pl-8' : 'pr-2.5') : ''
  return (
    <Link className={buttonClasses(variant, size, `${pad} ${className}`)} {...rest}>
      {children}
      {arrow && (
        <span
          className={`grid place-items-center rounded-full border border-current/35 bg-current/10 transition-transform duration-300 group-hover/button:translate-x-0.5 ${size === 'lg' ? 'ml-3 size-11' : 'size-8'}`}
          aria-hidden="true"
        >
          <ArrowRight size={size === 'lg' ? 22 : 16} strokeWidth={2.5} />
        </span>
      )}
    </Link>
  )
}
