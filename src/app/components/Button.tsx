import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'accent'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  fullWidth?: boolean
  children: ReactNode
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-[var(--ps-cerulean)] text-white hover:bg-[#075b77] focus-visible:outline-[var(--ps-cerulean)]',
  accent:
    'bg-[var(--ps-bold-pink)] text-white hover:bg-[#d9405f] focus-visible:outline-[var(--ps-bold-pink)]',
  secondary:
    'bg-white text-[var(--ps-cerulean)] border border-[var(--ps-border)] hover:border-[var(--ps-cerulean)] focus-visible:outline-[var(--ps-cerulean)]',
  ghost:
    'bg-transparent text-[var(--ps-text-secondary)] hover:bg-[var(--ps-surface-alt)] focus-visible:outline-[var(--ps-text-muted)]',
}

const sizeClasses: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3 text-base',
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-[var(--ps-radius-md)] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
