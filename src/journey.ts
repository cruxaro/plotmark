import { GROWTH_PER_BED } from './garden'
import { worldDiscoveries } from './world-progress'
import { regions, type Destination } from './regions'

type Stage = {
  at: number
  name: string
  terrain: string
  life: string
  explore: string
  visit: Destination
  preview?: 'bed' | 'tree' | 'overview'
}
const [trail, bend, edge, woods, highland, valley, ancient, beyond] = regions

export const journeyStages: Stage[] = [
  {
    at: 0,
    name: 'Bare Bed',
    terrain: 'Six planting spots in a timber bed.',
    life: 'The bed is ready for its first seed.',
    explore: 'Complete a task to plant a sprout.',
    visit: 'bed',
    preview: 'bed',
  },
  {
    at: 1,
    name: 'First Sprout',
    terrain: 'The original bed.',
    life: 'A basil sprout breaks the soil.',
    explore: 'Water recent growth or watch the next plant take shape.',
    visit: 'bed',
    preview: 'bed',
  },
  {
    at: GROWTH_PER_BED,
    name: trail.name,
    terrain: trail.detail,
    life: 'Six mature plants and a swallow over the clearing. A cottage and its dog arrive next.',
    explore: 'Pull back to the valley or return to the bed at Trailhead.',
    visit: trail.id,
  },
  {
    at: 19,
    name: 'First Tree',
    terrain: 'Open ground between the clearing and the river.',
    life: 'An oak sapling beside the footpath.',
    explore: 'Find the oak in the Field Guide and move in for a closer look.',
    visit: trail.id,
    preview: 'tree',
  },
  {
    at: 42,
    name: 'Riverside Grove',
    terrain: 'A full grove around the trail and riverbanks.',
    life: 'Oak, birch, pine, and willow. Butterflies, a rabbit, a heron, and a deer share the grove.',
    explore: 'Visit a resident or follow the river into the next grove.',
    visit: trail.id,
  },
  {
    at: bend.at,
    name: bend.name,
    terrain: bend.detail,
    life: 'Willows shade the water where the beaver swims.',
    explore: 'Visit the lodge and look across the shallows.',
    visit: bend.id,
  },
  {
    at: edge.at,
    name: edge.name,
    terrain: edge.detail,
    life: 'A fox and deer move through the glades.',
    explore: 'Explore the edge of the woods and find the fox.',
    visit: edge.id,
  },
  {
    at: woods.at,
    name: woods.name,
    terrain: woods.detail,
    life: 'Closer stands of birch and pine. An owl rests above the creek.',
    explore: 'Follow the creek or pull back to see the earlier reaches.',
    visit: woods.id,
  },
  {
    at: highland.at,
    name: highland.name,
    terrain: highland.detail,
    life: 'Older pines shelter an elk on the slope.',
    explore:
      'Open Forest overview to follow the river back to its first grove.',
    visit: highland.id,
  },
  {
    at: valley.at,
    name: valley.name,
    terrain: valley.detail,
    life: 'Tall mature trees and a hawk above the second valley.',
    explore:
      'Look across both valleys, then follow the river back to Trailhead.',
    visit: valley.id,
    preview: 'overview',
  },
  {
    at: ancient.at,
    name: ancient.name,
    terrain: ancient.detail,
    life: 'Young trees fill clearings below older canopies.',
    explore: 'Pull back over the valleys or pick any earlier region.',
    visit: ancient.id,
    preview: 'overview',
  },
  {
    at: beyond.at,
    name: beyond.name,
    terrain: beyond.detail,
    life: 'Each further contribution adds a tree beyond the ridge.',
    explore: 'Keep following the river as new groves form.',
    visit: beyond.id,
    preview: 'overview',
  },
]

const earlierDiscoveries = [
  { at: 24, name: 'Butterflies at the trailhead flowers' },
  { at: 30, name: 'A rabbit along the footpath' },
  { at: 36, name: 'A heron at the shallows' },
  { at: 72, name: 'Stepping stones beside the river' },
  { at: 160, name: 'Alder on the riverbank' },
  { at: 360, name: 'A fallen log at the woodland edge' },
  { at: 750, name: 'A fir in the woods' },
  { at: 1600, name: 'A cedar above the river' },
  { at: 3500, name: 'A yew in the old-growth valley' },
  { at: 7500, name: 'A second footpath through the ancient forest' },
] as const

export const discoveries = [...earlierDiscoveries, ...worldDiscoveries].sort(
  (a, b) => a.at - b.at,
)

export function currentStage(count: number) {
  return Math.max(
    0,
    journeyStages.findLastIndex((stage) => stage.at <= count),
  )
}
