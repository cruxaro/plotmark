import { expect, it } from 'vitest'
import { dailyGrowth, historyDays } from '../src/progress'

it('keeps missing days separate from zero and carries decreases into quiet days', () => {
  const days = historyDays('2026-12-10', 7)
  const records = [
    { id: 1, at: days[2].start + 50, count: 0 },
    { id: 2, at: days[3].start + 25, count: 1 },
    { id: 3, at: days[3].start + 25, count: 2 },
    { id: 4, at: days[4].start, count: 1 },
  ]
  expect(dailyGrowth(days, records).map(({ count }) => count)).toEqual([
    null,
    null,
    0,
    2,
    1,
    1,
    1,
  ])
  expect(dailyGrowth(days, records)[6]).toEqual({
    date: '2026-12-10',
    count: 1,
    revision: 4,
  })
  expect(
    dailyGrowth(days, [{ id: 1, at: days[0].start - 1, count: 3 }]).map(
      ({ count }) => count,
    ),
  ).toEqual(Array(7).fill(3))
})
