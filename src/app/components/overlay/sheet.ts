export type SheetSnap = 'peek' | 'half' | 'full'

/** Bottom sheet heights as a share of the screen. */
export const sheetHeights: Record<SheetSnap, number> = { peek: 0.25, half: 0.54, full: 0.86 }
