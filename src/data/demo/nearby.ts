/**
 * Parking areas near each destination, in the order the screens show them.
 *
 * The order is set by hand. The first area that suits the driver and has space
 * is marked as recommended. There is no scoring here: the algorithm that weighs
 * distance against availability arrives in Part 6D and replaces this list.
 */
export const nearbyAreas: Record<string, string[]> = {
  chancellery: ['demo-chancellery-court', 'demo-moto-central', 'demo-dtc-loop', 'demo-faculty-a', 'demo-law'],
  dtc: ['demo-dtc-loop', 'demo-moto-central', 'demo-moto-north', 'demo-kk2', 'demo-um-central', 'demo-law'],
  umcentral: ['demo-moto-central', 'demo-um-central', 'demo-faculty-a', 'demo-kk10', 'demo-lakeside', 'demo-law'],
  fsktm: ['demo-moto-fsktm', 'demo-faculty-a', 'demo-chancellery-court', 'demo-um-central', 'demo-lakeside'],
  kk10: ['demo-moto-north', 'demo-kk2', 'demo-kk10', 'demo-um-central'],
  kk2: ['demo-moto-north', 'demo-kk2', 'demo-dtc-loop', 'demo-kk10', 'demo-law'],
  ppum: ['demo-ppum', 'demo-um-central', 'demo-moto-fsktm', 'demo-lakeside'],
  sports: ['demo-sports', 'demo-moto-fsktm', 'demo-faculty-a', 'demo-chancellery-court'],
  law: ['demo-moto-central', 'demo-dtc-loop', 'demo-moto-north', 'demo-um-central', 'demo-law'],
}
