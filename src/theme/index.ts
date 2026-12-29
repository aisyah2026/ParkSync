/**
 * Shared theme configuration. Mirrors the CSS custom properties in
 * `tokens.css` so TypeScript code can reference brand values without
 * hardcoding hex colours across components.
 */
export const brand = {
  platinum: '#EAEBED',
  softPink: '#DB6C79',
  boldPink: '#ED4D6E',
  cerulean: '#086788',
  blueGreen: '#07A0C3',
} as const

export const status = {
  available: '#07A0C3',
  occupied: '#ED4D6E',
  reserved: '#086788',
  restricted: '#9CA3AF',
  unverified: '#F59E0B',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#ED4D6E',
} as const

export const fonts = {
  heading: "'Manrope', 'Inter', system-ui, sans-serif",
  body: "'Inter', system-ui, 'Segoe UI', sans-serif",
} as const

export const theme = { brand, status, fonts } as const
