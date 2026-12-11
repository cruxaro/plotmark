export const MAX_TITLE_LENGTH = 240
export const PIN_LIMIT = 3

export const priorities = ['normal', 'high', 'low'] as const
export const repeats = ['daily', 'weekly', 'monthly'] as const
export type Priority = (typeof priorities)[number]
export type Repeat = (typeof repeats)[number]
export type TaskDraft = {
  title: string
  dueDate: string | null
  priority?: Priority
  repeat?: Repeat | null
}
export type Task = TaskDraft & {
  id: string
  createdAt: number
  completion: { at: number; token: string } | null
  pinnedAt?: number | null
  repeatDay?: number
  repeatScheduled?: true
}
export type TaskView = 'Open' | 'Today' | 'Upcoming' | 'Completed' | 'Calendar'

export function isPinned(task: Task) {
  return !task.completion && task.pinnedAt != null
}

export function localDate(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function untilNextDay(now: Date) {
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  return midnight.getTime() - now.getTime()
}

export function validDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !value.startsWith('0000') &&
    value === localDate(new Date(`${value}T12:00:00`))
  )
}

export function normalizeDraft({
  title,
  dueDate,
  priority,
  repeat,
}: TaskDraft): TaskDraft {
  const trimmed = title.trim()
  if (!trimmed || trimmed.length > MAX_TITLE_LENGTH) {
    throw new Error(`Enter a title of 1 to ${MAX_TITLE_LENGTH} characters.`)
  }

  if (dueDate && !validDate(dueDate)) throw new Error('Enter a valid due date.')
  if (priority !== undefined && !priorities.includes(priority))
    throw new Error('Choose a valid priority.')
  if (repeat && (!repeats.includes(repeat) || !dueDate))
    throw new Error('Repeating tasks need a due date.')

  return {
    title: trimmed,
    dueDate: dueDate || null,
    ...(priority !== undefined ? { priority } : {}),
    ...(repeat !== undefined ? { repeat } : {}),
  }
}

export function nextOccurrence(task: Task, today: string) {
  if (!task.repeat || !task.dueDate || task.repeatScheduled) return null
  const date = new Date(`${task.dueDate}T12:00:00Z`)
  if (task.repeat === 'monthly') {
    const day = task.repeatDay ?? date.getUTCDate()
    date.setUTCDate(1)
    date.setUTCMonth(date.getUTCMonth() + 1)
    const currentMonth = `${today.slice(0, 7)}-01`
    if (date.getTime() < Date.parse(currentMonth))
      date.setTime(Date.parse(currentMonth))
    const clamp = () => {
      const end = new Date(date)
      end.setUTCMonth(end.getUTCMonth() + 1, 0)
      date.setUTCDate(Math.min(day, end.getUTCDate()))
    }
    clamp()
    if (date.getTime() <= Date.parse(`${today}T12:00:00Z`)) {
      date.setUTCMonth(date.getUTCMonth() + 1, 1)
      clamp()
    }
  } else {
    const step = (task.repeat === 'daily' ? 1 : 7) * 86_400_000
    const elapsed = Date.parse(`${today}T12:00:00Z`) - date.getTime()
    date.setTime(
      date.getTime() + Math.max(1, Math.floor(elapsed / step) + 1) * step,
    )
  }
  const next = date.toISOString().slice(0, 10)
  return validDate(next) ? next : null
}

export function isDue(task: Task, today: string) {
  return task.dueDate !== null && task.dueDate <= today
}

function byCreation(first: Task, second: Task) {
  return first.createdAt - second.createdAt || first.id.localeCompare(second.id)
}

function byDueDate(first: Task, second: Task) {
  if (first.dueDate === second.dueDate) {
    const rank = { high: 0, normal: 1, low: 2 }
    return (
      rank[first.priority ?? 'normal'] - rank[second.priority ?? 'normal'] ||
      byCreation(first, second)
    )
  }
  if (first.dueDate === null) return 1
  if (second.dueDate === null) return -1
  return first.dueDate < second.dueDate ? -1 : 1
}

export function groupTasks(tasks: Task[], today: string) {
  const open = tasks.filter((task) => !task.completion).sort(byDueDate)
  return {
    Open: open,
    Today: open.filter((task) => isDue(task, today)),
    Upcoming: open.filter(
      (task) => task.dueDate !== null && task.dueDate > today,
    ),
    Completed: tasks
      .filter((task) => task.completion)
      .sort(
        (first, second) =>
          (second.completion?.at ?? 0) - (first.completion?.at ?? 0) ||
          byCreation(first, second),
      ),
  }
}

export function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(undefined, options).format(
    new Date(`${date}T12:00:00`),
  )
}
