import { describe, expect, it } from 'vitest'
import { currentStage, journeyStages } from '../src/journey'
import {
  forestCount,
  groveTrees,
  groveWildlife,
  treeDiscoveries,
} from '../src/forest'
import {
  grovePosition,
  mapRegion,
  mapSite,
  overviewExtent,
  overviewHeight,
  overviewTrees,
  surveyExtent,
  territoryDistance,
  territoryEdge,
  waterMargin,
  worldRiver,
} from '../src/landscape'
import { siteById, worldScale, zoomLimits } from '../src/world-progress'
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

describe('connected territory', () => {
  it('unlocks a broad band in all directions with a constant survey camera through 5,000', () => {
    const stages = [18, 100, 250, 500, 1000, 2500, 5000, 10000]
    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      for (const [i, stage] of stages.entries()) {
        if (!i) continue
        const before = territoryEdge(stage - 1, angle)
        const after = territoryEdge(stage, angle)
        expect(after).toBeGreaterThan(before * 1.22)
        const middle = (before + after) / 2
        expect(
          territoryDistance(Math.cos(angle) * middle, Math.sin(angle) * middle),
        ).toBeGreaterThan(overviewExtent(stage - 1))
        expect(
          territoryDistance(Math.cos(angle) * middle, Math.sin(angle) * middle),
        ).toBeLessThan(overviewExtent(stage))
      }
    }
    expect(new Set([100, 500, 2500, 5000].map(surveyExtent)).size).toBe(1)
    expect(overviewExtent(10001)).toBeGreaterThan(overviewExtent(10000))
  })

  it('anchors the bed, earlier trees and marked habitats to the same map', () => {
    expect(mapRegion(regions[0])).toEqual({ x: 0, z: 0 })
    const original = overviewTrees(500)
      .slice(0, 24)
      .map(({ x, z }) => ({ x, z }))
    expect(
      overviewTrees(700)
        .slice(0, 24)
        .map(({ x, z }) => ({ x, z })),
    ).toEqual(original)
    expect(overviewHeight(0, 0, 100)).toBe(overviewHeight(0, 0, 5000))
    const lake = grovePosition(30)
    expect(lake.x).toBe(worldRiver(lake.z))
    expect(waterMargin(lake.x, lake.z)).toBeLessThan(0)
    for (const id of [
      'cottage',
      'tractor',
      'dolphin',
      'puffins',
      'lions',
    ] as const) {
      const site = siteById(id)!
      const point = mapSite(site)
      expect(territoryDistance(point.x, point.z)).toBeLessThan(
        overviewExtent(site.at),
      )
    }
  })

  it('moves from the garden through the valley, regions and orbit before space', () => {
    for (const [zoom, name] of [
      [0, 'Garden'],
      [zoomLimits.forest, 'Forest'],
      [zoomLimits.valley, 'Valley'],
      [zoomLimits.regions, 'Regions'],
      [zoomLimits.orbit, 'Orbit'],
      [zoomLimits.space, 'Space'],
      [zoomLimits.far, 'Space'],
    ] as const)
      expect(worldScale(zoom)).toBe(name)
  })
})
