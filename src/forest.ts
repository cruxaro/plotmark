import { GROWTH_PER_BED } from './garden'

export const TREES_PER_GROVE = 24
export const groveLength = 32
export const valleyStart = -17
export const valleyEnd = valleyStart + groveLength
export const clearing = { x: -6.7, z: 5.25 }

export type Point = { x: number; z: number; height?: number; zoom?: number }
type TreeSpecies = 'Pine' | 'Oak' | 'Birch' | 'Willow'
type Animal = 'Swallow' | 'Butterflies' | 'Rabbit' | 'Heron' | 'Deer'
export type Resident = TreeSpecies | Animal

export const fieldNotes: Record<Resident, string> = {
  Pine: 'Tiered needles on the higher ground.',
  Oak: 'A broad canopy at the edge of the clearing.',
  Birch: 'Pale trunks and light leaves in the mixed stands.',
  Willow: 'Long branches leaning over the riverbank.',
  Swallow: 'Circles over the open valley.',
  Butterflies: 'Visit the flowers by the trailhead.',
  Rabbit: 'Forages in the grass at the grove’s edge.',
  Heron: 'Wades in the shallows by a river bend.',
  Deer: 'Browses among the trees on the far bank.',
}

const wildlifeArrivals: [Animal, number][] = [
  ['Swallow', 0],
  ['Butterflies', 6],
  ['Rabbit', 12],
  ['Heron', 18],
  ['Deer', 24],
]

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
    (grove % 3 === 2 ? cove * 0.45 : 0)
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
  [-7.65, 10.9, 'Oak'],
  [-13.5, 9.6, 'Pine'],
  [-5.4, 12.2, 'Birch'],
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
  const x =
    riverX(grove, z) + bank + (grove ? (scatter(seed + 21) - 0.5) * 0.7 : 0)
  const species =
    grove === 0 ||
    kind === 'Willow' ||
    kind === 'Pine' ||
    scatter(seed + 57) < 0.53
      ? kind
      : kind === 'Oak'
        ? 'Birch'
        : 'Oak'
  const age = Math.min(
    1,
    Math.max(0, (totalTrees - grove * TREES_PER_GROVE - slot - 1) / 11),
  )
  return {
    x,
    z,
    species,
    size: (0.49 + age * 0.51) * (0.92 + scatter(seed + 13) * 0.21),
    slot,
  }
}

export function groveTrees(contributions: number, grove: number) {
  return Array.from(
    { length: groveTreeCount(contributions, grove) },
    (_, slot) => groveTree(grove, slot, forestCount(contributions)),
  )
}

export function forestWildlife(contributions: number) {
  if (contributions < GROWTH_PER_BED) return []
  const trees = forestCount(contributions)
  return wildlifeArrivals
    .filter(([, arrival]) => trees >= arrival)
    .map(([animal]) => animal)
}

export function wildlifePoint(animal: Animal): Point {
  switch (animal) {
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
      return { x: trailX(0, 1.3) - 1.38, z: 1.3, height: 0.32, zoom: 1.7 }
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
}

export function forestArrival(from: number, to: number) {
  if (to < GROWTH_PER_BED || to <= from) return ''
  const arrivals: string[] = []
  if (from < GROWTH_PER_BED) arrivals.push('The river valley opened.')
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
