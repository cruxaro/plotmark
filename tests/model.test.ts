import { describe, expect, it } from 'vitest'
import {
  bedCount,
  bedGrowth,
  completionMessage,
  GROWTH_PER_BED,
  planting,
} from '../src/garden'
import {
  groupTasks,
  localDate,
  normalizeDraft,
  untilNextDay,
  type Task,
} from '../src/tasks'

describe('garden', () => {
  it('moves from empty through three stages, then starts the next slot', () => {
    expect(
      [0, 1, 2, 3, 4].map((growth) => planting(0, 0, growth).stage),
    ).toEqual([0, 1, 2, 3, 3])
    expect(planting(0, 1, 4)).toEqual({ stage: 1, variety: 'Calendula' })
    expect(completionMessage(1)).toContain('A sprout appeared.')
    expect(completionMessage(3)).toContain('matured')
  })

  it('starts a new bed on overflow and derives a single bed from a large count', () => {
    expect(bedCount(0)).toBe(1)
    expect(bedCount(GROWTH_PER_BED)).toBe(1)
    expect(bedCount(GROWTH_PER_BED + 1)).toBe(2)
    expect(bedGrowth(GROWTH_PER_BED + 1, 0)).toBe(GROWTH_PER_BED)
    expect(bedGrowth(GROWTH_PER_BED + 1, 1)).toBe(1)
    expect(planting(1, 0, 1)).toEqual({ stage: 1, variety: 'Calendula' })
    expect(completionMessage(GROWTH_PER_BED + 1)).toContain('a new bed')
    const count = 1_000_000
    expect(bedGrowth(count, bedCount(count) - 1)).toBe(count % GROWTH_PER_BED)
  })
})

describe('task dates and ordering', () => {
  it('validates local calendar dates and trims titles', () => {
    expect(
      normalizeDraft({ title: '  Water the basil ', dueDate: '2028-02-29' }),
    ).toEqual({
      title: 'Water the basil',
      dueDate: '2028-02-29',
    })
    expect(() =>
      normalizeDraft({ title: 'Task', dueDate: '2026-02-29' }),
    ).toThrow('valid due date')
    expect(() => normalizeDraft({ title: '   ', dueDate: null })).toThrow(
      'title',
    )
    expect(() =>
      normalizeDraft({ title: 'x'.repeat(241), dueDate: null }),
    ).toThrow('title')
  })

  it('calculates midnight using the local calendar', () => {
    const evening = new Date(2026, 11, 31, 23, 59, 59, 500)
    expect(localDate(evening)).toBe('2026-12-31')
    expect(untilNextDay(evening)).toBe(500)
    expect(localDate(new Date(evening.getTime() + 500))).toBe('2027-01-01')
  })

  it('includes overdue and due-today tasks and orders ties by creation and ID', () => {
    const base = { title: 'Task', createdAt: 50, completion: null }
    const tasks: Task[] = [
      { ...base, id: 'd', dueDate: null },
      { ...base, id: 'b', dueDate: '2026-12-10' },
      { ...base, id: 'c', dueDate: '2026-12-11' },
      { ...base, id: 'a', dueDate: '2026-12-10' },
      { ...base, id: 'prior', dueDate: '2026-12-09' },
      {
        ...base,
        id: 'done',
        dueDate: '2026-12-10',
        completion: { at: 100, token: 'done' },
      },
    ]
    const groups = groupTasks(tasks, '2026-12-10')
    expect(groups.Open.map(({ id }) => id)).toEqual([
      'prior',
      'a',
      'b',
      'c',
      'd',
    ])
    expect(groups.Today.map(({ id }) => id)).toEqual(['prior', 'a', 'b'])
    expect(groups.Completed.map(({ id }) => id)).toEqual(['done'])
  })
})
