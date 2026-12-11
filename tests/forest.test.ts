import { describe, expect, it } from 'vitest'
import { overviewTrees } from '../src/landscape'
import {
  clearing,
  forestArrival,
  forestCount,
  forestWildlife,
  groveCount,
  groveTrees,
  groveTreeCount,
  riverWidth,
  riverX,
  trailX,
  TREES_PER_GROVE,
  valleyEnd,
  valleyStart,
} from '../src/forest'
import { GROWTH_PER_BED } from '../src/garden'

describe('living forest', () => {
  it('opens on the completed bed and adds one tree per contribution', () => {
    const bed = GROWTH_PER_BED
    expect(groveCount(bed - 1)).toBe(0)
    expect(forestWildlife(bed - 1)).toEqual([])
    expect(groveCount(bed)).toBe(1)
    expect(groveTrees(bed, 0)).toEqual([])
    expect(groveTrees(bed + 1, 0)).toEqual([
      expect.objectContaining({ species: 'Oak', slot: 0 }),
    ])
    expect(forestArrival(bed - 1, bed)).toBe('The river valley opened.')
    expect(forestArrival(bed, bed + 1)).toBe('An oak took root.')
    expect(forestArrival(bed + 1, bed)).toBe('')
  })

  it('derives wildlife and grove boundaries from the visible count', () => {
    const arrivals = [
      [18, 'Swallow'],
      [24, 'Butterflies'],
      [30, 'Rabbit'],
      [36, 'Heron'],
      [42, 'Deer'],
    ] as const
    for (const [count, animal] of arrivals) {
      expect(forestWildlife(count - 1)).not.toContain(animal)
      expect(forestWildlife(count)).toContain(animal)
    }
    expect(groveCount(42)).toBe(1)
    expect(groveTreeCount(42, 0)).toBe(TREES_PER_GROVE)
    expect(groveCount(43)).toBe(2)
    expect(groveTreeCount(43, 1)).toBe(1)
    expect(forestArrival(23, 24)).toContain('Butterflies arrived.')
    expect(forestArrival(42, 43)).toBe('A new grove started upriver.')
  })

  it('keeps placement stable and rendering bounded as trees mature', () => {
    const first = groveTrees(19, 0)[0]
    const older = groveTrees(42, 0)[0]
    expect(older).toMatchObject({
      x: first.x,
      z: first.z,
      species: first.species,
    })
    expect(older.size).toBeGreaterThan(first.size)
    expect(groveTrees(19, 0)[0]).toEqual(first)
    const many = 40_000
    const grove = groveCount(many) - 1
    expect(groveTrees(many, grove)).toHaveLength(forestCount(many) % 24)
    expect(groveTrees(many, 0)).toHaveLength(24)
    expect(groveTrees(many, grove - 1)).toHaveLength(24)
    expect(groveTrees(many, grove - 1)).not.toEqual(groveTrees(many, 0))
    expect(riverX(grove, valleyEnd)).toBe(riverX(grove - 1, valleyStart))
    expect(riverWidth(grove, valleyEnd)).toBe(
      riverWidth(grove - 1, valleyStart),
    )
  })

  it('keeps the bed, paths and water clear of tree trunks', () => {
    for (let grove = 0; grove < 40; grove++) {
      for (const tree of groveTrees(2000, grove)) {
        expect(Math.abs(tree.x - riverX(grove, tree.z))).toBeGreaterThan(
          riverWidth(grove, tree.z),
        )
        expect(Math.abs(tree.x - trailX(grove, tree.z))).toBeGreaterThan(1.25)
        if (grove === 0) {
          expect(
            Math.hypot(tree.x - clearing.x, tree.z - clearing.z),
          ).toBeGreaterThan(3.3)
        }
      }
    }
  })
})
it('bounds regional canopy and retains stationary trees when detail drops', () => {
  const key = ({ grove, slot }: { grove: number; slot: number }) =>
    `${grove}:${slot}`
  const before = new Map(overviewTrees(10_018).map((tree) => [key(tree), tree]))
  const after = overviewTrees(10_019)
  expect(before.size).toBe(1250)
  expect(after.length).toBeLessThanOrEqual(1250)
  for (const tree of after.slice(0, -1)) {
    expect(before.get(key(tree))).toMatchObject({
      x: tree.x,
      z: tree.z,
      species: tree.species,
    })
  }
  expect(overviewTrees(100_000).length).toBeLessThanOrEqual(1250)
})
