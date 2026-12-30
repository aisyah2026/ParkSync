/**
 * Overlay geometry for `hero-phone-campus.webp`, in the pixel space of the
 * 2200 x 1420 render. The values are projected from the Blender scene in
 * `tools/illustrations/phone.py`, which prints them after each render. Update
 * them together with the image if the camera or street layout changes.
 */
export const HERO_VIEW = { width: 2200, height: 1420 } as const

export const HERO_ROUTE =
  'M733.8 931.4 L1136.3 699.0 L1143.7 695.2 L1151.1 692.5 L1158.5 690.9 L1165.9 690.4 L1173.3 690.9 L1180.7 692.5 L1188.2 695.2 L1195.6 699.0 L1225.2 716.1 L1232.7 719.8 L1240.1 722.5 L1247.5 724.1 L1254.9 724.7 L1262.3 724.1 L1269.7 722.5 L1277.2 719.8 L1284.6 716.1 L1554.8 560.1 L1561.3 555.8 L1565.9 551.5 L1568.7 547.2 L1569.7 542.9 L1568.7 538.7 L1565.9 534.4 L1561.3 530.1 L1554.8 525.8 L1521.9 506.8 L1515.4 502.5 L1510.7 498.2 L1508.0 493.9 L1507.0 489.7 L1508.0 485.4 L1510.7 481.1 L1515.4 476.8 L1521.9 472.5 L1561.4 449.7'

export const HERO_POINTS = {
  start: { x: 651.8, y: 978.7 },
  destination: { x: 1640, y: 292 },
  parkingNorth: { x: 833, y: 640 },
  parkingSouth: { x: 1094.7, y: 847 },
} as const

/** Dashed survey frame on the ground plane around the phone. */
export const HERO_FRAME = [
  { x: 860, y: 1408 },
  { x: 2340, y: 542 },
  { x: 1480, y: 34 },
  { x: 0, y: 900 },
] as const
