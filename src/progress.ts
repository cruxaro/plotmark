import type { HistoryRecord } from './storage'
import { localDate } from './tasks'

export type Period = 7 | 30
export type HistoryDay = { date: string; start: number; end: number }
export type GrowthDay = {
  date: string
  count: number | null
  revision: number | null
}

export function historyDays(today: string, period: Period): HistoryDay[] {
  const day = new Date(today + 'T12:00:00')
  day.setDate(day.getDate() - period + 1)
  return Array.from({ length: period }, () => {
    const date = localDate(day)
    const start = new Date(day).setHours(0, 0, 0, 0)
    day.setDate(day.getDate() + 1)
    return { date, start, end: new Date(day).setHours(0, 0, 0, 0) }
  })
}

// Records arrive in timestamp order, with the IndexedDB primary key breaking ties.
export function dailyGrowth(
  days: HistoryDay[],
  records: HistoryRecord[],
): GrowthDay[] {
  let index = 0
  let latest: HistoryRecord | undefined
  return days.map(({ date, end }) => {
    while (index < records.length && records[index].at < end) {
      latest = records[index++]
    }
    return { date, count: latest?.count ?? null, revision: latest?.id ?? null }
  })
}

export function consistency(days: HistoryDay[], records: HistoryRecord[]) {
  const active = new Set<string>()
  let previous: HistoryRecord | undefined
  for (const record of records) {
    if (previous && !record.starting && record.count > previous.count) {
      active.add(localDate(new Date(record.at)))
    }
    previous = record
  }
  let activeDays = 0
  let best = 0
  let streak = 0
  for (const { date } of days) {
    if (active.has(date)) {
      activeDays++
      best = Math.max(best, ++streak)
    } else streak = 0
  }
  return { activeDays, best }
}
