import {
  forestCount,
  groveCount,
  groveLength,
  groveTree,
  riverWidth,
  riverX,
  scatter,
  valleyEnd,
  type ForestTree,
} from './forest'
import { groveRegion, TREES_PER_GROVE } from './regions'

export function reachDistance(reach: number) {
  return 11.4 * (Math.sqrt(Math.max(0, reach) + 1) - 1)
}

export function overviewExtent(count: number) {
  const openTerrain = count >= 500 ? 13 + Math.min(12, count / 450) : 4
  return Math.max(14, reachDistance(groveCount(count)) + openTerrain)
}

function reachAt(distance: number) {
  return (distance / 11.4 + 1) ** 2 - 1
}

export function overviewRegion(distance: number, count: number) {
  return groveRegion(Math.floor(reachAt(distance)), count)
}

export function overviewRiver(distance: number) {
  return (
    11 * Math.sin(distance / 16) +
    6 * Math.sin(distance / 8.1) +
    distance * 0.11
  )
}

export function overviewBank(distance: number, side: number) {
  const basin =
    (side < 0 ? 10.8 : 7.4) * Math.exp(-((distance - 120) ** 2) / 530)
  const opening = Math.min(1, distance / 8)
  const contour =
    15.2 +
    opening *
      (Math.min(distance / 6.3, 16) + 4.35 * Math.sin(distance / 13 + side)) +
    basin
  return overviewRiver(distance) + side * contour
}

export function overviewRiverWidth(distance: number) {
  return (
    1.5 + 0.65 * Math.sin(distance / 7.2) ** 2 + Math.min(2.6, distance / 62)
  )
}

export function overviewHeight(x: number, distance: number, count: number) {
  const side = x < overviewRiver(distance) ? -1 : 1
  const bank = (x - overviewRiver(distance)) * side
  if (bank <= overviewRiverWidth(distance) + 0.08) return -0.3
  const profile = overviewRegion(distance, count).at
  const crest =
    profile >= 10000
      ? 15
      : profile >= 5000
        ? 13
        : profile >= 2500
          ? 11
          : profile >= 1000
            ? 16
            : profile >= 500
              ? 7.2
              : 4.6
  const across =
    bank / Math.abs(overviewBank(distance, side) - overviewRiver(distance))
  const ridge = Math.exp(-((across - 0.76) ** 2) / 0.09)
  const folds =
    0.67 +
    0.3 * Math.sin(distance * 0.15 + side * 1.7) +
    0.11 * Math.sin(distance * 0.27 + across * 8)
  return (
    Math.min(1, (bank - overviewRiverWidth(distance)) / 4.2) *
    (0.7 + ridge * crest * folds)
  )
}

export function overviewTrees(count: number) {
  const total = forestCount(count)
  const stride = Math.max(1, Math.ceil(total / 1250))
  const trees: (ForestTree & { distance: number })[] = []
  for (let index = 0; index < total; index += stride) {
    const ordinal = Math.min(
      total - 1,
      index + Math.floor(scatter(index + 496) * stride),
    )
    const grove = Math.floor(ordinal / TREES_PER_GROVE)
    const tree = groveTree(grove, ordinal % TREES_PER_GROVE, total)
    const distance = reachDistance(grove + (valleyEnd - tree.z) / groveLength)
    const offset = tree.x - riverX(grove, tree.z)
    const side = Math.sign(offset)
    const scale =
      Math.abs(overviewBank(distance, side) - overviewRiver(distance)) / 16.7
    const x =
      overviewRiver(distance) +
      side *
        (overviewRiverWidth(distance) +
          Math.max(0.15, Math.abs(offset) - riverWidth(grove, tree.z)) *
            scale *
            0.8)
    trees.push({ ...tree, x, z: -distance, distance })
  }
  return trees
}
