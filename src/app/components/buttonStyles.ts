export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'accent'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-[image:var(--ps-gradient-royal)] text-white shadow-soft hover:shadow-float',
  accent:
    'bg-[image:var(--ps-gradient-action)] text-white shadow-action inset-shadow-[0_1.5px_0_rgb(255_255_255/0.28)] hover:brightness-105',
  secondary: 'ps-glass text-royal-deep hover:text-navy',
  ghost: 'text-royal-deep hover:bg-white/60',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-10 px-4 text-sm',
  md: 'min-h-12 px-6 text-base',
  lg: 'min-h-16 px-6 sm:px-8 text-[1.15rem]',
}

/** Shared by `Button` and `ButtonLink` so actions and links look the same. */
export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  extra = '',
): string {
  return `group/button inline-flex items-center justify-center gap-3 rounded-full font-bold transition duration-300 ease-[var(--ps-ease-out)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transform-none ${variantClasses[variant]} ${sizeClasses[size]} ${extra}`
}
