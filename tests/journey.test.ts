import { describe, expect, it } from 'vitest'
import { currentStage, journeyStages } from '../src/journey'
import {
  forestCount,
  groveTrees,
  groveWildlife,
  treeDiscoveries,
} from '../src/forest'
import { overviewExtent, overviewTrees } from '../src/landscape'
import {
  groveRegion,
  regionGrove,
  regions,
  TREES_PER_GROVE,
  unlockedRegions,
} from '../src/regions'
import { GROWTH_PER_BED } from '../src/garden'

describe('forest journey', () => {
  it('uses the exact saved total for every stage and recalculates on a decrease', () => {
    for (const [index, stage] of journeyStages.entries()) {
      expect(currentStage(stage.at)).toBe(index)
      if (index > 0) expect(currentStage(stage.at - 1)).toBe(index - 1)
    }
    expect(currentStage(10_101)).toBe(journeyStages.length - 1)
    expect(forestCount(10_101)).toBe(10_083)
  })

  it('adds a visitable region only when its milestone is earned', () => {
    for (const [index, region] of regions.entries()) {
      expect(unlockedRegions(region.at)).toHaveLength(index + 1)
      expect(unlockedRegions(region.at - 1)).toHaveLength(index)
      expect(groveRegion(regionGrove(region), region.at)).toEqual(region)
      if (index > 0)
        expect(groveRegion(regionGrove(region), region.at - 1).id).not.toBe(
          region.id,
        )
    }
  })

  it('uses real trees and residents for each discovery', () => {
    for (const { species, at } of treeDiscoveries) {
      const grove = Math.floor((at - GROWTH_PER_BED - 1) / TREES_PER_GROVE)
      expect(
        groveTrees(at - 1, grove).map((tree) => tree.species),
      ).not.toContain(species)
      expect(groveTrees(at, grove).at(-1)?.species).toBe(species)
    }
    for (const [at, animal] of [
      [100, 'Beaver'],
      [250, 'Fox'],
      [500, 'Owl'],
      [1000, 'Elk'],
      [2500, 'Hawk'],
    ] as const) {
      const region = regions.find((region) => region.at === at)!
      const home = regionGrove(region)
      expect(groveWildlife(at, home)).toContain(animal)
      expect(groveWildlife(at - 1, home)).not.toContain(animal)
    }
  })

  it('expands the overview and bounds distant foliage even beyond 10,000 contributions', () => {
    const earlier = overviewExtent(500)
    const next = overviewExtent(2500)
    const ancient = overviewExtent(5000)
    expect(earlier).toBeLessThan(next)
    expect(next).toBeLessThan(ancient)
    expect(ancient).toBeLessThan(overviewExtent(10_005))
    expect(overviewTrees(18)).toEqual([])
    expect(overviewTrees(19)).toHaveLength(1)
    expect(overviewTrees(500)).toHaveLength(482)
    const samples = overviewTrees(100_000)
    expect(samples.length).toBeLessThanOrEqual(1250)
    expect(samples).toEqual(overviewTrees(100_000))
    expect(
      samples.every((tree) => tree.distance <= overviewExtent(100_000)),
    ).toBe(true)
  })
})
