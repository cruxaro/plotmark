import type { Contribution, HistoryRecord, Presentation } from './storage'
import {
  MAX_TITLE_LENGTH,
  PIN_LIMIT,
  priorities,
  repeats,
  validDate,
  isPinned,
  type Task,
} from './tasks'

export type WorkspaceBackup = {
  format: 'plotmark'
  version: 1
  tasks: Task[]
  growth: Contribution[]
  history: HistoryRecord[]
  presentation: Presentation[]
}

export const BACKUP_BYTES = 64 * 1024 * 1024
const MAX_RECORDS = 500_000
const MAX_TIMESTAMP = 8_640_000_000_000_000

function record(
  value: unknown,
  keys: string[],
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).every((key) => keys.includes(key))
  )
}

function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max
  )
}

function id(value: unknown): value is string {
  return typeof value === 'string' && /^[\w:-]{1,128}$/.test(value)
}

export function validateTask(value: unknown): value is Task {
  if (
    !record(value, [
      'id',
      'title',
      'dueDate',
      'createdAt',
      'completion',
      'pinnedAt',
      'priority',
      'repeat',
      'repeatDay',
      'repeatScheduled',
    ])
  )
    return false
  return (
    id(value.id) &&
    typeof value.title === 'string' &&
    value.title.trim().length > 0 &&
    value.title.length <= MAX_TITLE_LENGTH &&
    (value.dueDate === null || validDate(value.dueDate)) &&
    integer(value.createdAt, 0, MAX_TIMESTAMP) &&
    (value.completion === null ||
      (record(value.completion, ['at', 'token']) &&
        integer(value.completion.at, 0, MAX_TIMESTAMP) &&
        id(value.completion.token))) &&
    (value.pinnedAt == null || integer(value.pinnedAt, 0, MAX_TIMESTAMP)) &&
    (value.priority === undefined ||
      priorities.some((priority) => priority === value.priority)) &&
    (value.repeat == null ||
      (value.dueDate !== null &&
        repeats.some((repeat) => repeat === value.repeat))) &&
    (value.repeatDay === undefined ||
      (value.repeat === 'monthly' && integer(value.repeatDay, 1, 31))) &&
    (value.repeatScheduled === undefined || value.repeatScheduled === true)
  )
}

export function validateHistory(value: unknown): value is HistoryRecord {
  return (
    record(value, ['id', 'at', 'count', 'starting']) &&
    integer(value.id, 1, Number.MAX_SAFE_INTEGER - 1) &&
    integer(value.at, 0, MAX_TIMESTAMP) &&
    integer(value.count, 0, Number.MAX_SAFE_INTEGER) &&
    (value.starting === undefined || value.starting === true)
  )
}

function validatePresentation(value: unknown): value is Presentation {
  return (
    record(value, ['id', 'count']) &&
    id(value.id) &&
    (value.id === 'watered' || /^arrival:[\w:-]+$/.test(value.id)) &&
    integer(value.count, 0, Number.MAX_SAFE_INTEGER)
  )
}

function list<T>(value: unknown, valid: (item: unknown) => item is T): T[] {
  if (
    !Array.isArray(value) ||
    value.length > MAX_RECORDS ||
    !value.every(valid)
  ) {
    throw new Error('The backup contains invalid or unsupported records.')
  }
  return value
}

function unique<T>(items: T[], key: (item: T) => string | number) {
  const keys = new Set(items.map(key))
  if (keys.size !== items.length)
    throw new Error('The backup contains duplicate records.')
  return keys
}

export function parseBackup(value: unknown): WorkspaceBackup {
  if (
    !record(value, [
      'format',
      'version',
      'tasks',
      'growth',
      'history',
      'presentation',
    ]) ||
    value.format !== 'plotmark' ||
    value.version !== 1
  ) {
    throw new Error('Choose a supported Plotmark backup.')
  }
  const tasks = list(value.tasks, validateTask)
  const growth = list(
    value.growth,
    (item): item is Contribution => record(item, ['taskId']) && id(item.taskId),
  )
  const history = list(value.history, validateHistory)
  const presentation = list(value.presentation, validatePresentation)
  unique(tasks, ({ id }) => id)
  unique(history, ({ id }) => id)
  unique(presentation, ({ id }) => id)
  const ledger = unique(growth, ({ taskId }) => taskId)
  const last = history.reduce<HistoryRecord | undefined>(
    (latest, item) => (!latest || item.id > latest.id ? item : latest),
    undefined,
  )
  const watered = presentation.find(({ id }) => id === 'watered')
  if (
    tasks.some((task) => Boolean(task.completion) !== ledger.has(task.id)) ||
    tasks.filter(isPinned).length > PIN_LIMIT ||
    last?.count !== growth.length ||
    history.some(({ count }) => count > MAX_RECORDS) ||
    !watered ||
    watered.count > growth.length ||
    presentation.some(({ count }) => count > MAX_RECORDS)
  ) {
    throw new Error('The backup contains inconsistent task or garden history.')
  }
  return {
    format: 'plotmark',
    version: 1,
    tasks,
    growth,
    history,
    presentation,
  }
}
