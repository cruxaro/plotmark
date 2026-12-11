import { GROWTH_PER_BED } from './garden'
import { siteById, type SiteId } from './world-progress'

export const TREES_PER_GROVE = 24

export const regions = [
  {
    id: 'trailhead',
    name: 'Trailhead',
    at: GROWTH_PER_BED,
    detail:
      'A footpath beside the original bed and the first reach of the river.',
  },
  {
    id: 'willow-bend',
    name: 'Willow Bend',
    at: 100,
    detail:
      'A willow bend and gravel banks north of Trailhead. The valley opens on both sides of the river.',
  },
  {
    id: 'woodland-edge',
    name: 'Woodland Edge',
    at: 250,
    detail:
      'The western glades meet scattered trees and paths out toward the farms.',
  },
  {
    id: 'deep-woods',
    name: 'Deep Woods',
    at: 500,
    detail:
      'A darker woodland on the northwest rise and a rocky creek feeding the main river.',
  },
  {
    id: 'highland',
    name: 'Highland Forest',
    at: 1000,
    detail:
      'Pine ridges rise in the northwest above the first valley and its forks.',
  },
  {
    id: 'old-growth',
    name: 'Old-Growth Valley',
    at: 2500,
    detail:
      'The land opens into a second valley and a widening estuary with pale coastal rocks.',
  },
  {
    id: 'ancient',
    name: 'Ancient Forest',
    at: 5000,
    detail:
      'The north woods, coastal wetlands, and warmer southern grasslands form one connected landscape.',
  },
  {
    id: 'beyond',
    name: 'Beyond the Ridge',
    at: 10000,
    detail:
      'New ground wraps around Trailhead, reaching past the western ridges, through the southern grasslands, and out to the coast.',
  },
] as const

export type Region = (typeof regions)[number]
export type RegionId = Region['id']

export function unlockedRegions(count: number) {
  return regions.filter((region) => count >= region.at)
}

export function regionGrove(region: Region) {
  return Math.max(
    0,
    Math.floor((region.at - GROWTH_PER_BED - 1) / TREES_PER_GROVE),
  )
}

export function groveRegion(grove: number, count = Infinity): Region {
  return (
    regions.findLast(
      (region) => count >= region.at && grove >= regionGrove(region),
    ) ?? regions[0]
  )
}

export type Destination =
  RegionId | 'overview' | 'bed' | 'clearing' | `site:${SiteId}`

export function destination(value: string | null): Destination | null {
  if (value?.startsWith('site:')) {
    const site = siteById(value.slice(5))
    return site ? `site:${site.id}` : null
  }
  if (value === 'overview' || value === 'bed' || value === 'clearing')
    return value
  return regions.find((region) => region.id === value)?.id ?? null
}
