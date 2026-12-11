import {
  clearing,
  forestCount,
  groveCount,
  groveTree,
  riverWidth,
  riverX,
  scatter,
  sitePoint,
  type ForestTree,
  type Point,
} from './forest'
import { GROWTH_PER_BED } from './garden'
import { regionGrove, TREES_PER_GROVE, type Region } from './regions'
import type { WorldDiscovery } from './world-progress'

export const territoryBands = [
  { at: GROWTH_PER_BED, radius: 23 },
  { at: 100, radius: 44 },
  { at: 250, radius: 63 },
  { at: 500, radius: 85 },
  { at: 1000, radius: 116 },
  { at: 2500, radius: 158 },
  { at: 5000, radius: 224 },
  { at: 10000, radius: 309 },
] as const

export const trailheadScale = 1.28
export const seaLevel = -0.1

export function overviewExtent(count: number) {
  const band = territoryBands.findLast(({ at }) => count >= at)
  if (!band) return 0
  if (count < 10000) return band.radius
  return band.radius + 112 * Math.log2(1 + (count - 10000) / 18000)
}

export function surveyExtent(count: number) {
  return Math.max(overviewExtent(5000), overviewExtent(count))
}

export function ease(value: number) {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}

export function territoryEdge(count: number, angle: number) {
  const relief =
    1 +
    0.072 * Math.sin(angle * 3 + 0.24) +
    0.052 * Math.cos(angle * 5 - 1.08) +
    0.035 * Math.sin(angle * 9)
  return overviewExtent(count) * relief
}

export function territoryDistance(x: number, z: number) {
  return (
    Math.hypot(x, z) /
    (territoryEdge(18, Math.atan2(z, x)) / territoryBands[0].radius)
  )
}

// The bed is at (0, 0). This near reach is the same bend drawn around it up close.
export function worldRiver(z: number) {
  const local =
    (riverX(0, z / trailheadScale + clearing.z) - clearing.x) * trailheadScale
  const distant =
    11 +
    11 * Math.sin(z / 22) +
    8 * Math.sin(z / 41 + 0.3) +
    Math.max(0, z - 46) * 0.95
  const t = ease((Math.abs(z) - 16) / 25)
  return local + (distant - local) * t
}

export function worldRiverWidth(z: number) {
  const local = riverWidth(0, z / trailheadScale + clearing.z) * trailheadScale
  const lake = 9.4 * Math.exp(-((z - 55) ** 2) / 190)
  const estuary = 7.1 * ease((z - 88) / 42)
  const distant = 2.6 + 0.85 * Math.sin(z / 11) ** 2 + lake + estuary
  return local + (distant - local) * ease((Math.abs(z) - 16) / 25)
}

export function coast(z: number) {
  return (
    101 +
    18 * Math.cos(z / 39 + 0.74) +
    12 * Math.sin(z / 27) -
    Math.max(0, z) * 0.1 -
    18 * Math.exp(-((z - 86) ** 2) / 300)
  )
}

export function tributary(z: number) {
  return (
    worldRiver(-36) -
    Math.max(0, -z - 36) * 0.78 +
    Math.sin((z + 36) / 14) * 6.5
  )
}

export function creek(z: number) {
  return (
    worldRiver(42) - Math.max(0, z - 42) * 0.91 + Math.sin((z - 42) / 17) * 8
  )
}

export function waterMargin(x: number, z: number) {
  return Math.min(
    coast(z) - x,
    Math.abs(x - worldRiver(z)) - worldRiverWidth(z),
    z < -36 ? Math.abs(x - tributary(z)) - 1.45 : Infinity,
    z > 42 ? Math.abs(x - creek(z)) - 1.16 : Infinity,
  )
}

function hill(
  x: number,
  z: number,
  centerX: number,
  centerZ: number,
  width: number,
  length: number,
) {
  return Math.exp(
    -(((x - centerX) / width) ** 2 + ((z - centerZ) / length) ** 2),
  )
}

export function worldElevation(x: number, z: number) {
  const margin = waterMargin(x, z)
  if (margin < 0) return seaLevel + Math.max(-6.5, margin * 0.7)
  const highlands =
    20 * hill(x, z, -65, -72, 35, 52) +
    12 * hill(x, z, -139, 25, 35, 79) +
    28 * hill(x, z, -155, -138, 67, 44) +
    14 * hill(x, z, 40, -106, 43, 63) +
    9 * hill(x, z, -65, 106, 52, 41)
  const folds =
    2.05 +
    1.4 * Math.sin((x + z * 0.79) / 16) +
    0.94 * Math.cos((z - x * 0.42) / 8.5) +
    0.65 * Math.sin((x - z * 0.7) / 4.6)
  const meadow = 1 - 0.7 * hill(x, z, 0, 0, 11, 13)
  return (
    seaLevel + ease(margin / 8) * Math.max(0.35, (folds + highlands) * meadow)
  )
}

export function overviewHeight(x: number, z: number, count: number) {
  const radius = overviewExtent(count)
  const outer = ease(
    (radius - territoryDistance(x, z)) / Math.min(14, radius * 0.24),
  )
  const height = worldElevation(x, z)
  return (
    Math.min(height, seaLevel) +
    Math.max(0, height - seaLevel) * outer -
    (1 - outer) * 0.95
  )
}

export function groundColor(x: number, z: number, height: number) {
  const margin = waterMargin(x, z)
  if (margin < 3.3) return x > coast(z) - 12 ? 0xb5ab7e : 0x9caa78
  const grain =
    Math.sin(x / 11 + z / 19) * 0.35 + Math.sin(z / 8.6 - x / 12) * 0.3
  if (height > 21 + grain * 7) return height > 33 ? 0xacb3ac : 0x8d9b86
  if (z > 100 && x > -36) return grain > 0.11 ? 0x99a260 : 0xa9a56a
  if (height > 10 + grain * 4) return grain < -0.12 ? 0x6b885f : 0x83965f
  return grain < -0.14 ? 0x74945a : grain > 0.18 ? 0x9dac68 : 0x86a369
}

export type MapPoint = { x: number; z: number }

const landmarks = new Map<number, MapPoint>([
  [0, { x: 0, z: 0 }],
  [3, { x: worldRiver(-28) - 4, z: -28 }],
  [4, { x: 28, z: 12 }],
  [5, { x: worldRiver(26) + 4, z: 26 }],
  [8, { x: -22, z: 26 }],
  [9, { x: -43, z: 22 }],
  [12, { x: 37, z: 32 }],
  [20, { x: -46, z: -56 }],
  [30, { x: worldRiver(57), z: 57 }],
  [40, { x: -56, z: -51 }],
  [62, { x: 41, z: -67 }],
  [103, { x: 58, z: 86 }],
  [131, { x: 82, z: 49 }],
  [207, { x: 14, z: 135 }],
  [415, { x: -141, z: -139 }],
  [432, { x: tributary(-155), z: -155 }],
  [465, { x: -164, z: 165 }],
])

export function grovePosition(grove: number): MapPoint {
  const landmark = landmarks.get(grove)
  if (landmark) return landmark
  const established = GROWTH_PER_BED + grove * TREES_PER_GROVE + 1
  const available = overviewExtent(established)
  const inner = overviewExtent(
    territoryBands.findLast(({ at }) => at < established)?.at ?? 18,
  )
  // Tiers are filled in opposing directions before the next layer becomes available.
  const theta = grove * 2.399963 + (scatter(grove + 319) - 0.5) * 0.33
  const limit = Math.min(
    available - 7.1,
    0.91 * territoryEdge(established, theta) - 3.2,
  )
  const distance = Math.max(
    7,
    limit * (0.53 + scatter(grove + 321) * 0.41) +
      Math.min(4, (available - inner) * 0.12),
  )
  const z = Math.sin(theta) * distance
  let x = Math.min(coast(z) - 6, Math.cos(theta) * distance)
  const river = worldRiver(z)
  if (Math.abs(x - river) < worldRiverWidth(z) + 3.8)
    x =
      river +
      (x > river && river + worldRiverWidth(z) + 5 < coast(z) ? 1 : -1) *
        (worldRiverWidth(z) + 4.4)
  return { x, z }
}

export function groveMapScale(grove: number) {
  return grove === 0 ? trailheadScale : 0.39 + 0.1 * scatter(grove + 86)
}

export function mapGrovePoint(grove: number, { x, z }: Point): MapPoint {
  if (!grove)
    return {
      x: (x - clearing.x) * trailheadScale,
      z: (z - clearing.z) * trailheadScale,
    }
  const anchor = grovePosition(grove)
  const scale = groveMapScale(grove)
  return {
    x: anchor.x + (x - riverX(grove, 0) * 0.4) * scale,
    z: anchor.z + z * scale,
  }
}

export function mapSite(site: WorldDiscovery) {
  return mapGrovePoint(site.grove, sitePoint(site.id, site.grove))
}

export function mapRegion(region: Region) {
  return grovePosition(regionGrove(region))
}

export function nearestGrove(count: number, point: MapPoint) {
  if (!count || territoryDistance(point.x, point.z) > overviewExtent(count))
    return null
  let best = null
  let distance = Infinity
  // Quantize the search for very long-running saves. The active map geometry stays bounded too.
  const total = groveCount(count)
  const step = Math.max(1, Math.ceil(total / 1800))
  for (let index = 0; index < total; index += step) {
    const center = grovePosition(index)
    const delta = (center.x - point.x) ** 2 + (center.z - point.z) ** 2
    if (delta >= distance) continue
    best = index
    distance = delta
  }
  return best
}

export function overviewTrees(count: number) {
  const total = forestCount(count)
  const target = Math.min(1250, total)
  const trees: (ForestTree & { distance: number; grove: number })[] = []
  for (let sample = 0; sample < target; sample++) {
    const first = Math.floor((sample * total) / target)
    const last = Math.floor(((sample + 1) * total) / target)
    const ordinal = first + Math.floor(scatter(first + 496) * (last - first))
    const grove = Math.floor(ordinal / TREES_PER_GROVE)
    const tree = groveTree(grove, ordinal % TREES_PER_GROVE, total)
    let { x, z } = mapGrovePoint(grove, tree)
    const radius = overviewExtent(GROWTH_PER_BED + grove * TREES_PER_GROVE + 1)
    const distance = territoryDistance(x, z)
    if (distance > radius - 2.7) {
      const fit = (radius - 2.7) / distance
      x *= fit
      z *= fit
    }
    const river = worldRiver(z)
    const margin = waterMargin(x, z)
    if (margin <= 0.1) {
      x = Math.min(coast(z) - 1, x + (x > river ? 1 : -1) * (0.75 - margin))
    }
    trees.push({ ...tree, x, z, grove, distance: Math.hypot(x, z) })
  }
  return trees
}
