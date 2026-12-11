import { GROWTH_PER_BED } from './garden'
import {
  worldDiscoveries,
  type SiteId,
  type WorldAnimal,
} from './world-progress'
import { groveRegion, regions, regionGrove, TREES_PER_GROVE } from './regions'

export { TREES_PER_GROVE } from './regions'
export const groveLength = 32
export const valleyStart = -17
export const valleyEnd = valleyStart + groveLength
export const clearing = { x: -6.7, z: 5.25 }

export type Point = {
  x: number
  z: number
  height?: number
  zoom?: number
  angle?: number
  lift?: number
  distance?: number
}
export type TreeSpecies =
  'Pine' | 'Oak' | 'Birch' | 'Willow' | 'Alder' | 'Fir' | 'Cedar' | 'Yew'
export type Animal =
  | 'Swallow'
  | 'Butterflies'
  | 'Rabbit'
  | 'Heron'
  | 'Deer'
  | 'Beaver'
  | 'Fox'
  | 'Owl'
  | 'Elk'
  | 'Hawk'
  | WorldAnimal
export type Resident = TreeSpecies | Animal

export const fieldNotes: Record<Resident, string> = {
  Pine: 'Tiered needles on the higher ground.',
  Oak: 'A broad canopy at the edge of the clearing.',
  Birch: 'Pale trunks and light leaves in the mixed stands.',
  Willow: 'Long branches leaning over the riverbank.',
  Alder: 'Small round leaves beside the quiet water.',
  Fir: 'A narrow crown above the sheltered woodland.',
  Cedar: 'Broad, separated tiers above the ridge.',
  Yew: 'Low, dark boughs in the old-growth shade.',
  Beaver: 'Swims the shallows near the lodge.',
  Fox: 'Keeps to the edge of the woodland glade.',
  Owl: 'Perches above the rocky creek.',
  Elk: 'Walks the high pine slopes.',
  Hawk: 'Circles above the second valley.',
  Swallow: 'Circles over the open valley.',
  Butterflies: 'Visit the flowers by the trailhead.',
  Rabbit: 'Forages in the grass at the grove’s edge.',
  Heron: 'Wades in the shallows by a river bend.',
  Deer: 'Browses among the trees on the far bank.',
  Dog: 'Rests on the cottage porch and trots by the gate.',
  Cat: 'Suns itself on the farmhouse wall.',
  Sparrows: 'Hop and perch near Willow Bend.',
  Kingfisher: 'Dives from a perch over the river.',
  Hens: 'Forage by the barn and field path.',
  Sheep: 'Graze together inside the field fence.',
  'River dolphin': 'Surfaces in the deep river bend.',
  Eagle: 'Circles over the Highland ridge.',
  Cows: 'Browse in the outer pasture.',
  Octopus: 'Crawls among the stones in the estuary.',
  Lions: 'Rest under the shade trees at the grassland edge.',
  Puffins: 'Perch on coastal rocks and make short flights over the waves.',
}

const wildlifeArrivals: { name: Animal; at: number; grove: number }[] = [
  { name: 'Swallow', at: GROWTH_PER_BED, grove: 0 },
  { name: 'Butterflies', at: 24, grove: 0 },
  { name: 'Rabbit', at: 30, grove: 0 },
  { name: 'Heron', at: 36, grove: 0 },
  { name: 'Deer', at: 42, grove: 0 },
  { name: 'Beaver', at: 100, grove: regionGrove(regions[1]) },
  { name: 'Deer', at: 250, grove: regionGrove(regions[2]) },
  { name: 'Fox', at: 250, grove: regionGrove(regions[2]) },
  { name: 'Owl', at: 500, grove: regionGrove(regions[3]) },
  { name: 'Elk', at: 1000, grove: regionGrove(regions[4]) },
  { name: 'Hawk', at: 2500, grove: regionGrove(regions[5]) },
  ...worldDiscoveries.flatMap((entry) =>
    'animal' in entry
      ? [{ name: entry.animal, at: entry.at, grove: entry.grove }]
      : [],
  ),
]

export const treeDiscoveries = [
  { at: 160, species: 'Alder' },
  { at: 750, species: 'Fir' },
  { at: 1600, species: 'Cedar' },
  { at: 3500, species: 'Yew' },
] as const

export type ForestTree = Point & {
  species: TreeSpecies
  size: number
  slot: number
}

export function forestCount(contributions: number) {
  return Math.max(0, contributions - GROWTH_PER_BED)
}

export function groveCount(contributions: number) {
  return contributions < GROWTH_PER_BED
    ? 0
    : Math.max(1, Math.ceil(forestCount(contributions) / TREES_PER_GROVE))
}

export function groveTreeCount(contributions: number, grove: number) {
  return Math.max(
    0,
    Math.min(
      TREES_PER_GROVE,
      forestCount(contributions) - grove * TREES_PER_GROVE,
    ),
  )
}

export function riverX(grove: number, z: number) {
  const along = z - grove * groveLength
  return 3 + Math.sin(along * 0.2) * 3.25 + Math.sin(along * 0.41 + 0.6) * 1.35
}

export function riverWidth(grove: number, z: number) {
  const cove =
    z === valleyEnd || z === valleyStart
      ? 0
      : Math.sin((Math.PI * (z - valleyStart)) / groveLength) ** 2
  return (
    1.95 +
    0.32 * Math.sin((z - grove * groveLength) * 0.35 + 1.6) +
    (grove % 3 === 2 ? cove * 0.45 : 0) +
    (grove === 30 ? cove * 1.6 : grove === 103 ? cove * 2.85 : 0)
  )
}

export function trailX(grove: number, z: number) {
  return (
    riverX(grove, z) - 10.4 + Math.sin((z - grove * groveLength) * 0.29) * 0.9
  )
}

export function scatter(index: number) {
  const mixed = Math.imul(index ^ 0x4bd9735a, 0x45d9f3b)
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296
}

// Trees are added across the valley in small stands. Distances are from the
// thalweg, so riverside trees follow the banks as the river bends.
const plantingSpots: [number, number, TreeSpecies][] = [
  [-6.1, 1, 'Oak'],
  [3.15, -0.4, 'Willow'],
  [-13.4, -3.6, 'Pine'],
  [-7.6, -1.6, 'Birch'],
  [6.6, -4.9, 'Oak'],
  [8.4, -6.9, 'Pine'],
  [-3.05, -6.5, 'Willow'],
  [-13.7, -7.6, 'Pine'],
  [5.7, -8.2, 'Birch'],
  [-7.5, -6.7, 'Birch'],
  [-6.2, -9.5, 'Oak'],
  [7.7, -1.8, 'Pine'],
  [3.18, 6.9, 'Willow'],
  [6.6, 8.4, 'Birch'],
  [8.8, 6.7, 'Oak'],
  [-5.05, -12.2, 'Birch'],
  [-3.25, -13.8, 'Willow'],
  [6.1, -12.5, 'Pine'],
  [-13.2, 11.7, 'Oak'],
  [-14.2, 8.9, 'Pine'],
  [6.4, 12.2, 'Birch'],
  [-14.65, 0.65, 'Oak'],
  [7.9, 2.9, 'Birch'],
  [4.8, 3, 'Oak'],
]

export function groveTree(
  grove: number,
  slot: number,
  totalTrees: number,
): ForestTree {
  const [bank, depth, kind] = plantingSpots[slot]
  const seed = (grove % 1009) * TREES_PER_GROVE + slot
  const shift = grove === 0 ? 0 : (scatter(seed) - 0.5) * 1.15
  const z = depth + shift
  const center = riverX(grove, z)
  const width = riverWidth(grove, z)
  const inset = bank + (grove ? (scatter(seed + 21) - 0.5) * 0.7 : 0)
  const x = center + Math.sign(inset) * Math.max(width + 0.57, Math.abs(inset))
  const plantedAt = GROWTH_PER_BED + grove * TREES_PER_GROVE + slot + 1
  const discovered = treeDiscoveries.findLast(({ at }) => at <= plantedAt)
  const varied =
    discovered && (discovered.at === plantedAt || scatter(seed + 133) < 0.14)
  const originalSpecies =
    grove === 0 ||
    kind === 'Willow' ||
    kind === 'Pine' ||
    scatter(seed + 57) < 0.53
      ? kind
      : kind === 'Oak'
        ? 'Birch'
        : 'Oak'
  const species = varied ? discovered.species : originalSpecies
  const habitat = groveRegion(grove, plantedAt)
  const oldGrowth = habitat.at >= 2500
  const age = Math.min(
    1,
    Math.max(
      0,
      (totalTrees - grove * TREES_PER_GROVE - slot - 1) /
        (oldGrowth ? 84 : habitat.at >= 250 ? 30 : 11),
    ),
  )
  return {
    x: species === 'Alder' ? center - width - 1.02 : x,
    z,
    species,
    size:
      (0.49 + age * 0.51) *
      (0.92 + scatter(seed + 13) * 0.21) *
      (1 + (oldGrowth ? 0.48 : habitat.at >= 500 ? 0.2 : 0) * age),
    slot,
  }
}

export function groveTrees(contributions: number, grove: number) {
  return Array.from(
    { length: groveTreeCount(contributions, grove) },
    (_, slot) => groveTree(grove, slot, forestCount(contributions)),
  )
}

export function forestHabitats(contributions: number) {
  return wildlifeArrivals.filter(({ at }) => contributions >= at)
}

export function forestWildlife(contributions: number) {
  return [...new Set(forestHabitats(contributions).map(({ name }) => name))]
}

export function groveWildlife(contributions: number, grove: number) {
  return forestHabitats(contributions)
    .filter((habitat) => habitat.grove === grove)
    .map(({ name }) => name)
}

export function sitePoint(id: SiteId, grove: number): Point {
  switch (id) {
    case 'cottage':
    case 'dog':
      return { x: -10.3, z: 2.35, height: id === 'dog' ? 0.6 : 1.15 }
    case 'farmhouse':
    case 'cat':
      return {
        x: trailX(grove, 4) - 2.8,
        z: 4,
        height: id === 'cat' ? 0.7 : 1.4,
      }
    case 'field':
    case 'hens':
    case 'orchard':
    case 'barn':
    case 'sheep':
    case 'tractor':
    case 'cows': {
      const z =
        id === 'barn' || id === 'hens' ? -3.5 : id === 'orchard' ? 6.8 : 2.9
      return {
        x: riverX(grove, z) - 5.8,
        z,
        height: 0.9,
        angle: 0.88,
        lift: 4.9,
        distance: 9.1,
      }
    }
    case 'stone-crossing':
      return {
        x: riverX(grove, -1),
        z: -1,
        height: 0.55,
        lift: 3.2,
        angle: 0.35,
      }
    case 'hill-cottage':
      return { x: trailX(grove, 2.2) - 2, z: 2.2, height: 1.05, lift: 2.4 }
    case 'hamlet':
      return { x: trailX(grove, 3) - 2, z: 3, height: 1.1 }
    case 'sparrows':
      return { x: trailX(grove, -2) + 1.15, z: -2, height: 0.8 }
    case 'kingfisher':
      return { x: riverX(grove, 1.9) - 1.9, z: 1.9, height: 1.05 }
    case 'dolphin':
      return {
        x: riverX(grove, 0.3),
        z: 0.3,
        height: 0.39,
        angle: -0.72,
        lift: 4.7,
        distance: 8.3,
      }
    case 'eagle':
      return {
        x: riverX(grove, -3.4) - 0.9,
        z: -3.4,
        height: 7.65,
        angle: 0.58,
        distance: 11.3,
        lift: 3.1,
      }
    case 'octopus':
      return {
        x: riverX(grove, 3.2) + riverWidth(grove, 3.2) * 0.6,
        z: 3.2,
        height: 0.32,
        angle: -0.34,
        lift: 2.65,
      }
    case 'orchid-glade':
      return {
        x: trailX(grove, 1.8) + 2.2,
        z: 1.8,
        height: 0.28,
        angle: 0.22,
        distance: 5.6,
      }
    case 'puffins':
      return {
        x: riverX(grove, 3.2) + riverWidth(grove, 3.2) + 1.2,
        z: 3.2,
        height: 0.56,
        lift: 2.7,
        angle: -0.55,
        distance: 6.8,
      }
    case 'lions':
      return { x: riverX(grove, 2.1) + 6.9, z: 2.1, height: 0.95 }
  }
}

export function wildlifePoint(animal: Animal, grove = 0): Point {
  if (animal === 'Deer' && grove > 0) {
    return { x: riverX(grove, -3) + 4.8, z: -3, height: 0.9, zoom: 1.48 }
  }
  const site = worldDiscoveries.find(
    (entry) => 'animal' in entry && entry.animal === animal,
  )
  if (site) return sitePoint(site.id, grove)
  switch (animal) {
    case 'Beaver':
      return {
        x: riverX(grove, 4.4) - riverWidth(grove, 4.4) * 0.67,
        z: 4.4,
        height: 0.34,
        zoom: 1.5,
      }
    case 'Fox':
      return { x: trailX(grove, 3.8) + 1.95, z: 3.8, height: 0.48, zoom: 1.6 }
    case 'Owl':
      return { x: riverX(grove, -2.4) - 6.7, z: -2.4, height: 2.38, zoom: 1.55 }
    case 'Elk':
      return { x: trailX(grove, 2.5) - 2.6, z: 2.5, height: 1.42, zoom: 1.23 }
    case 'Hawk':
      return { x: riverX(grove, -4), z: -4, height: 5.7, zoom: 0.88 }
    case 'Swallow':
      return { x: -1.8, z: -5.5, height: 4.25 }
    case 'Butterflies':
      return {
        x: clearing.x + 2.45,
        z: clearing.z + 1.85,
        height: 0.55,
        zoom: 1.5,
      }
    case 'Rabbit':
      return {
        x: trailX(0, 1.3) - 1.38,
        z: 1.3,
        height: 0.32,
        angle: -0.34,
        lift: 2.65,
        zoom: 1.7,
      }
    case 'Heron':
      return {
        x: riverX(0, 4.5) - riverWidth(0, 4.5) * 0.77,
        z: 4.5,
        height: 0.98,
        zoom: 1.52,
      }
    case 'Deer':
      return { x: riverX(0, -7.6) + 5.65, z: -7.6, height: 0.83, zoom: 1.46 }
  }
  return { x: trailX(grove, 0), z: 0 }
}

export function forestArrival(from: number, to: number) {
  if (to < GROWTH_PER_BED || to <= from) return ''
  const arrivals: string[] = []
  if (from < GROWTH_PER_BED) arrivals.push('The river valley opened.')
  const newRegion = regions.findLast(
    (region) =>
      region.at > GROWTH_PER_BED && from < region.at && to >= region.at,
  )
  if (newRegion) arrivals.push(`${newRegion.name} opened.`)
  const added = forestCount(to) - forestCount(from)
  if (added === 1) {
    const last = forestCount(to) - 1
    const slot = last % TREES_PER_GROVE
    const tree = groveTree(Math.floor(last / TREES_PER_GROVE), slot, last + 1)
    arrivals.push(
      slot === 0 && last > 0
        ? 'A new grove started upriver.'
        : `${tree.species === 'Oak' ? 'An' : 'A'} ${tree.species.toLowerCase()} took root${tree.species === 'Willow' ? ' by the river' : ''}.`,
    )
  } else if (added > 1) {
    arrivals.push(`${added} trees took root.`)
    if (groveCount(to) > Math.max(1, groveCount(from)))
      arrivals.push('New ground opened upriver.')
  }
  const previousWildlife = forestWildlife(from)
  const wildlife = forestWildlife(to).filter(
    (animal) => animal !== 'Swallow' && !previousWildlife.includes(animal),
  )
  if (wildlife.length === 1) {
    const animal = wildlife[0]
    arrivals.push(
      animal === 'Butterflies'
        ? 'Butterflies arrived.'
        : `A ${animal.toLowerCase()} arrived.`,
    )
  } else if (wildlife.length > 1) {
    arrivals.push('New wildlife arrived.')
  }
  return arrivals.join(' ')
}
