export type TransportVehicle = {
  garage: string
  route: number
  driver: string
  status: 'line' | 'park'
  station: number
  departure: string
  arrival: string
  energy: number | null
}

const garages = ['123', '124', '456', '789', '234', '567', '890', '345', '678', '901', '111', '222', '333', '444', '555']
const drivers = ['Иванов И.И.', 'Петров П.П.', 'Сидоров С.С.', 'Кузнецов К.К.', 'Смирнов А.В.', 'Новиков Н.Н.', 'Федоров Ф.Ф.', 'Морозов М.М.', 'Волков В.В.', 'Соколов С.А.', 'Лебедев Л.Л.', 'Козлов К.П.', 'Степанов С.Д.', 'Николаев Н.В.', 'Орлов О.О.']
export const transportRoutes = [3, 5, 8, 12, 15, 20]
export const transportPageSize = 15
const parkIndexes = new Set([3, 7, 11, 15, 19, 23, 27, 31, 35, 39, 43])

// Demonstration snapshot. The first 15 rows follow the supplied PDF.
export const transportVehicles: TransportVehicle[] = Array.from({ length: 45 }, (_, index) => {
  const hours = 5 + index % 10
  const minutes = index % 4 * 15
  const inPark = parkIndexes.has(index)
  return {
    garage: index < 15 ? garages[index] : String(600 + index * 7),
    driver: drivers[index % drivers.length],
    route: transportRoutes[index % transportRoutes.length],
    status: inPark ? 'park' : 'line',
    station: index % 8 + 1,
    departure: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    arrival: inPark ? '02:00' : `${21 + index % 3}:${String((minutes + 15) % 60).padStart(2, '0')}`,
    energy: inPark ? null : index < 15 ? 38 + index : 45,
  }
})
const lastOnline = transportVehicles.findLast((vehicle) => vehicle.status === 'line')!
lastOnline.energy! += 1543 - transportVehicles.reduce((sum, vehicle) => sum + (vehicle.energy ?? 0), 0)
