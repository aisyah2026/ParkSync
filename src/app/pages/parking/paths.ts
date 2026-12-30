/** Addresses inside the parking app. Every step can be linked, refreshed and reached with Back. */
export const paths = {
  intro: '/app',
  start: '/app/start',
  map: '/app/map',
  results: (destinationId: string) => `/app/parking/${destinationId}`,
  details: (destinationId: string, areaId: string) => `/app/parking/${destinationId}/${areaId}`,
  bays: (destinationId: string, areaId: string) => `/app/parking/${destinationId}/${areaId}/bays`,
  drive: (destinationId: string, areaId: string) => `/app/parking/${destinationId}/${areaId}/drive`,
  parked: (destinationId: string, areaId: string) => `/app/parking/${destinationId}/${areaId}/parked`,
  walk: (destinationId: string, areaId: string) => `/app/parking/${destinationId}/${areaId}/walk`,
  arrived: (destinationId: string, areaId: string) => `/app/parking/${destinationId}/${areaId}/arrived`,
}
