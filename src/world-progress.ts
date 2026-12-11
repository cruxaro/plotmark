export type WorldAnimal =
  | 'Dog'
  | 'Cat'
  | 'Sparrows'
  | 'Kingfisher'
  | 'Hens'
  | 'Sheep'
  | 'River dolphin'
  | 'Eagle'
  | 'Cows'
  | 'Octopus'
  | 'Lions'
  | 'Puffins'

type Discovery = {
  id: string
  at: number
  grove: number
  name: string
  description: string
  animal?: WorldAnimal
}

export const farmGrove = 12
export const worldDiscoveries = [
  {
    id: 'cottage',
    at: 24,
    grove: 0,
    name: 'Wood cottage',
    description: 'A timber cottage beside the trailhead path.',
  },
  {
    id: 'dog',
    at: 55,
    grove: 0,
    name: 'Cottage dog',
    description: 'Rests on the porch and trots between the cottage and gate.',
    animal: 'Dog',
  },
  {
    id: 'sparrows',
    at: 100,
    grove: 3,
    name: 'Sparrows',
    description: 'Hop along the gravel and perch near Willow Bend.',
    animal: 'Sparrows',
  },
  {
    id: 'farmhouse',
    at: 124,
    grove: 4,
    name: 'Stone farmhouse',
    description: 'A fieldstone house with a porch and garden.',
  },
  {
    id: 'kingfisher',
    at: 150,
    grove: 5,
    name: 'Kingfisher',
    description: 'Waits over the water, then dives from the bank.',
    animal: 'Kingfisher',
  },
  {
    id: 'cat',
    at: 180,
    grove: 4,
    name: 'Farmhouse cat',
    description: 'Suns on the low wall and wanders back into the shade.',
    animal: 'Cat',
  },
  {
    id: 'field',
    at: 320,
    grove: farmGrove,
    name: 'Fenced fields',
    description: 'Low fences mark the pasture at the woodland edge.',
  },
  {
    id: 'hens',
    at: 375,
    grove: farmGrove,
    name: 'Hens',
    description: 'Scratch and peck in the grass by the farm path.',
    animal: 'Hens',
  },
  {
    id: 'orchard',
    at: 430,
    grove: farmGrove,
    name: 'Orchard',
    description: 'Blossoming cherry and ripe apple trees beside the fields.',
  },
  {
    id: 'barn',
    at: 610,
    grove: farmGrove,
    name: 'Barn',
    description: 'A weathered red barn at the end of the farm track.',
  },
  {
    id: 'sheep',
    at: 650,
    grove: farmGrove,
    name: 'Sheep',
    description: 'Graze together in the fenced pasture.',
    animal: 'Sheep',
  },
  {
    id: 'dolphin',
    at: 750,
    grove: 30,
    name: 'River dolphin',
    description: 'Swims through the deep river bend and surfaces for air.',
    animal: 'River dolphin',
  },
  {
    id: 'tractor',
    at: 860,
    grove: farmGrove,
    name: 'Tractor and planted rows',
    description: 'A tractor follows the field lanes and parks beside the barn.',
  },
  {
    id: 'eagle',
    at: 1000,
    grove: 40,
    name: 'Eagle',
    description: 'Glides in wide circles above the Highland ridge.',
    animal: 'Eagle',
  },
  {
    id: 'hamlet',
    at: 1400,
    grove: 8,
    name: 'Countryside hamlet',
    description:
      'Three houses with different roofs, porches, and gardens along the old path.',
  },
  {
    id: 'orchid-glade',
    at: 1550,
    grove: 62,
    name: 'Orchid glade',
    description: 'Small pink orchids flower in the sheltered eastern hollow.',
  },
  {
    id: 'cows',
    at: 2100,
    grove: farmGrove,
    name: 'Cows',
    description: 'Grazing cattle share the outer field.',
    animal: 'Cows',
  },
  {
    id: 'octopus',
    at: 2500,
    grove: 103,
    name: 'Coastal octopus',
    description: 'Crawls across stones in the estuary shallows.',
    animal: 'Octopus',
  },
  {
    id: 'puffins',
    at: 3200,
    grove: 131,
    name: 'Puffins',
    description: 'Orange-billed puffins gather on pale rocks at the coast.',
    animal: 'Puffins',
  },
  {
    id: 'lions',
    at: 5000,
    grove: 207,
    name: 'Grassland lions',
    description:
      'Rest in shade, walk through dry grass, and sometimes break into a run.',
    animal: 'Lions',
  },
  {
    id: 'stone-crossing',
    at: 10400,
    grove: 432,
    name: 'Ridge crossing',
    description:
      'A run of pale stepping stones across a shallow river reach beyond the ridge.',
  },
  {
    id: 'hill-cottage',
    at: 11200,
    grove: 465,
    name: 'Hill cottage',
    description: 'A low plaster house sheltered by the new upland woodland.',
  },
] as const satisfies readonly Discovery[]

export type WorldDiscovery = (typeof worldDiscoveries)[number]
export type SiteId = WorldDiscovery['id']
export function discoveryAt(count: number) {
  return worldDiscoveries.find((discovery) => discovery.at === count)
}
export function siteById(id: string) {
  return worldDiscoveries.find((discovery) => discovery.id === id)
}
export function discoveriesIn(count: number, grove: number) {
  return worldDiscoveries.filter(
    (discovery) => discovery.grove === grove && discovery.at <= count,
  )
}
export function isWorldAnimal(value: string): value is WorldAnimal {
  return worldDiscoveries.some(
    (discovery) => 'animal' in discovery && discovery.animal === value,
  )
}

export const zoomLimits = {
  forest: 0.11,
  valley: 0.27,
  regions: 0.565,
  orbit: 0.865,
  space: 1.13,
  far: 1.46,
}
export type WorldScale =
  'Garden' | 'Forest' | 'Valley' | 'Regions' | 'Orbit' | 'Space'

export function isOrbital(scale: WorldScale) {
  return scale === 'Orbit' || scale === 'Space'
}
export function worldScale(zoom: number): WorldScale {
  if (zoom >= zoomLimits.space) return 'Space'
  if (zoom >= zoomLimits.orbit) return 'Orbit'
  if (zoom >= zoomLimits.regions) return 'Regions'
  if (zoom >= zoomLimits.valley) return 'Valley'
  return zoom >= zoomLimits.forest ? 'Forest' : 'Garden'
}
