export const MAX_TITLE_LENGTH = 240
export const PIN_LIMIT = 3

export type TaskDraft = { title: string; dueDate: string | null }
export type Task = TaskDraft & {
  id: string
  createdAt: number
  completion: { at: number; token: string } | null
  pinnedAt?: number | null
}
export type TaskView = 'Open' | 'Today' | 'Completed'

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

export function normalizeDraft({ title, dueDate }: TaskDraft): TaskDraft {
  const trimmed = title.trim()
  if (!trimmed || trimmed.length > MAX_TITLE_LENGTH) {
    throw new Error(`Enter a title of 1 to ${MAX_TITLE_LENGTH} characters.`)
  }

  if (dueDate) {
    const noon = new Date(`${dueDate}T12:00:00`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
      dueDate.startsWith('0000') ||
      localDate(noon) !== dueDate
    ) {
      throw new Error('Enter a valid due date.')
    }
  }

  return { title: trimmed, dueDate: dueDate || null }
}

export function isDue(task: Task, today: string) {
  return task.dueDate !== null && task.dueDate <= today
}

function byCreation(first: Task, second: Task) {
  return first.createdAt - second.createdAt || first.id.localeCompare(second.id)
}

function byDueDate(first: Task, second: Task) {
  if (first.dueDate === second.dueDate) return byCreation(first, second)
  if (first.dueDate === null) return 1
  if (second.dueDate === null) return -1
  return first.dueDate < second.dueDate ? -1 : 1
}

export function groupTasks(tasks: Task[], today: string) {
  const open = tasks.filter((task) => !task.completion).sort(byDueDate)
  return {
    Open: open,
    Today: open.filter((task) => isDue(task, today)),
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
