import Dexie, { liveQuery, type EntityTable, type Transaction } from 'dexie'
import {
  isPinned,
  normalizeDraft,
  PIN_LIMIT,
  type Task,
  type TaskDraft,
} from './tasks'

type Contribution = { taskId: string }
export type HistoryRecord = {
  id: number
  at: number
  count: number
  starting?: true
}
type Presentation = { id: 'watered' | `arrival:${string}`; count: number }

async function startGardenHistory(transaction: Transaction) {
  const count = await transaction.table('growth').count()
  await transaction
    .table('history')
    .add({ at: Date.now(), count, starting: true })
  await transaction.table('presentation').add({ id: 'watered', count })
}

export class PlotmarkDatabase extends Dexie {
  tasks!: EntityTable<Task, 'id'>
  growth!: EntityTable<Contribution, 'taskId'>
  history!: EntityTable<HistoryRecord, 'id'>
  presentation!: EntityTable<Presentation, 'id'>

  constructor(name = 'plotmark') {
    super(name)
    this.version(1).stores({ tasks: 'id', growth: 'taskId' })
    this.version(2)
      .stores({ history: '++id', presentation: 'id' })
      .upgrade(startGardenHistory)
    this.version(3).stores({ history: '++id,at' })
    this.on('populate', startGardenHistory)
  }

  snapshot() {
    return this.transaction('r', this.tasks, this.growth, async () => {
      const [tasks, count] = await Promise.all([
        this.tasks.toArray(),
        this.growth.count(),
      ])
      return { tasks, count }
    })
  }

  observe() {
    return liveQuery(() => this.snapshot())
  }

  gardenSnapshot(revision: number | null = null) {
    return this.transaction(
      'r',
      this.growth,
      this.history,
      this.presentation,
      async () => {
        const [count, watered, record] = await Promise.all([
          this.growth.count(),
          this.presentation.get('watered'),
          revision === null ? undefined : this.history.get(revision),
        ])
        const [previous, next] = record
          ? await Promise.all([
              this.history.where('id').below(record.id).last(),
              this.history.where('id').above(record.id).first(),
            ])
          : [await this.history.orderBy('id').last(), undefined]
        return {
          revision,
          count,
          wateredCount: watered?.count ?? 0,
          record,
          previous: previous?.id,
          next: next?.id,
        }
      },
    )
  }

  claimArrivals(candidates: readonly { id: string; at: number }[]) {
    return this.transaction('rw', this.growth, this.presentation, async () => {
      const count = await this.growth.count()
      const arrivals: string[] = []
      for (const candidate of candidates) {
        const id = `arrival:${candidate.id}` as const
        if (candidate.at <= count && !(await this.presentation.get(id))) {
          await this.presentation.add({ id, count })
          arrivals.push(candidate.id)
        }
      }
      return arrivals
    })
  }

  observeGarden(revision: number | null) {
    return liveQuery(() => this.gardenSnapshot(revision))
  }

  observeHistory(start: number, end: number) {
    return liveQuery(() =>
      this.transaction('r', this.history, async () => {
        const [before, records] = await Promise.all([
          this.history.where('at').below(start).last(),
          this.history.where('at').between(start, end, true, false).toArray(),
        ])
        return before ? [before, ...records] : records
      }),
    )
  }

  private pinnedCount() {
    return this.tasks.filter(isPinned).limit(PIN_LIMIT).count()
  }

  setPinned(id: string, pinned: boolean) {
    return this.transaction('rw', this.tasks, async () => {
      const task = await this.tasks.get(id)
      if (!task || task.completion) return 'unavailable'
      if (pinned && !isPinned(task)) {
        if ((await this.pinnedCount()) >= PIN_LIMIT) return 'full'
        await this.tasks.update(id, { pinnedAt: Date.now() })
      } else if (!pinned && isPinned(task)) {
        await this.tasks.update(id, { pinnedAt: null })
      }
      return pinned ? 'pinned' : 'unpinned'
    })
  }

  waterNewGrowth() {
    return this.transaction('rw', this.growth, this.presentation, async () => {
      const to = await this.growth.count()
      const from = (await this.presentation.get('watered'))?.count ?? 0
      if (to <= from) return null
      await this.presentation.put({ id: 'watered', count: to })
      return { from, to }
    })
  }

  async addTask(draft: TaskDraft) {
    const fields = normalizeDraft(draft)
    const id = crypto.randomUUID()
    await this.tasks.add({
      ...fields,
      id,
      createdAt: Date.now(),
      completion: null,
    })
    return id
  }

  async editTask(id: string, draft: TaskDraft) {
    return (await this.tasks.update(id, normalizeDraft(draft))) > 0
  }

  completeTask(id: string) {
    return this.transaction(
      'rw',
      this.tasks,
      this.growth,
      this.history,
      async () => {
        const task = await this.tasks.get(id)
        if (!task || task.completion) return null

        const token = crypto.randomUUID()
        const at = Date.now()
        await this.tasks.update(id, { completion: { at, token } })
        await this.growth.add({ taskId: id })
        const count = await this.growth.count()
        await this.history.add({ at, count })
        return { token, count }
      },
    )
  }

  reopenTask(id: string, expectedToken?: string) {
    return this.transaction(
      'rw',
      this.tasks,
      this.growth,
      this.history,
      this.presentation,
      async () => {
        const task = await this.tasks.get(id)
        if (
          !task?.completion ||
          (expectedToken && task.completion.token !== expectedToken)
        ) {
          return false
        }

        const slotTaken =
          task.pinnedAt != null && (await this.pinnedCount()) >= PIN_LIMIT
        await this.tasks.update(id, {
          completion: null,
          ...(slotTaken ? { pinnedAt: null } : {}),
        })
        await this.growth.delete(id)
        const count = await this.growth.count()
        await this.history.add({ at: Date.now(), count })
        const watered = await this.presentation.get('watered')
        if (watered && watered.count > count) {
          await this.presentation.put({ ...watered, count })
        }
        return true
      },
    )
  }

  deleteTask(id: string) {
    return this.transaction('rw', this.tasks, this.growth, async () => {
      const task = await this.tasks.get(id)
      if (task) await this.tasks.delete(id)
      // The ledger retains only the task ID after a completed task is deleted.
      return task
    })
  }
}

export const db = new PlotmarkDatabase()
