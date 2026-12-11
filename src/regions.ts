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
    detail: 'A broad, quiet bend with a gravel bank and a beaver lodge.',
  },
  {
    id: 'woodland-edge',
    name: 'Woodland Edge',
    at: 250,
    detail: 'Open glades meet stands of mixed-height trees.',
  },
  {
    id: 'deep-woods',
    name: 'Deep Woods',
    at: 500,
    detail: 'A sheltered woodland and a rocky creek that feeds the main river.',
  },
  {
    id: 'highland',
    name: 'Highland Forest',
    at: 1000,
    detail: 'A high pine ridge above the earlier reaches of the river.',
  },
  {
    id: 'old-growth',
    name: 'Old-Growth Valley',
    at: 2500,
    detail:
      'The river curves into a second valley of tall trees and fallen timber.',
  },
  {
    id: 'ancient',
    name: 'Ancient Forest',
    at: 5000,
    detail: 'Connected valleys with layered canopies and a dense understory.',
  },
  {
    id: 'beyond',
    name: 'Beyond the Ridge',
    at: 10000,
    detail: 'The river continues past the last ridge into new woodland.',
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
