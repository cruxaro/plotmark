export const varieties = [
  'Basil',
  'Calendula',
  'Oats',
  'Nasturtium',
  'Fern',
  'Chamomile',
] as const
export const stages = ['Sprout', 'Young', 'Mature'] as const

export type Stage = 0 | 1 | 2 | 3
export type Variety = (typeof varieties)[number]
export type WateringRange = { from: number; to: number }

export const PLANTS_PER_BED = 6
export const GROWTH_PER_PLANT = stages.length
export const GROWTH_PER_BED = PLANTS_PER_BED * GROWTH_PER_PLANT

export function bedCount(contributions: number) {
  return Math.max(1, Math.ceil(contributions / GROWTH_PER_BED))
}

export function bedGrowth(contributions: number, bedIndex: number) {
  return Math.max(
    0,
    Math.min(contributions - bedIndex * GROWTH_PER_BED, GROWTH_PER_BED),
  )
}

export function planting(bedIndex: number, slot: number, growth: number) {
  const stage = Math.max(
    0,
    Math.min(growth - slot * GROWTH_PER_PLANT, GROWTH_PER_PLANT),
  ) as Stage
  const variety = varieties[(bedIndex + slot) % varieties.length]
  return { stage, variety }
}

export function completionMessage(count: number) {
  if (count === 1) return 'Task completed. A sprout appeared.'
  if ((count - 1) % GROWTH_PER_BED === 0)
    return 'Task completed. A sprout started a new bed.'
  if (count % GROWTH_PER_PLANT === 1)
    return 'Task completed. A new sprout appeared.'
  if (count % GROWTH_PER_PLANT === 2) return 'Task completed. Your sprout grew.'
  return 'Task completed. A plant matured.'
}
