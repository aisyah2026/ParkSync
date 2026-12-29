/**
 * Shared theme configuration. Mirrors the CSS custom properties in
 * `tokens.css` so TypeScript code (charts, canvas, 3D materials) can use brand
 * values without hardcoding hex colours. Keep both files in step.
 */
export const brand = {
  cloud: '#EFF4FC',
  powder: '#DCE7F8',
  sky: '#B9CFF0',
  royal: '#3975D5',
  rose: '#EF476F',
  navy: '#14284D',
  white: '#FFFFFF',
  royalBright: '#3F8CF4',
  royalDeep: '#285BB0',
  roseDeep: '#CF2D58',
  route: '#38B6FF',
} as const

export const status = {
  available: '#3975D5',
  occupied: '#EF476F',
  reserved: '#6F7FB8',
  restricted: '#93A1BD',
  unverified: '#7B68B5',
  success: '#179162',
  warning: '#D6830C',
  error: '#CF2D58',
} as const

export const fonts = {
  heading: "'Manrope', 'Inter', system-ui, sans-serif",
  body: "'Inter', system-ui, 'Segoe UI', sans-serif",
} as const

/** Minimum widths in pixels. Mirrors `--breakpoint-*` in `src/index.css`. */
export const breakpoints = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 } as const

export const theme = { brand, status, fonts, breakpoints } as const
