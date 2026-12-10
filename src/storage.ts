import Dexie, { liveQuery, type EntityTable, type Transaction } from 'dexie'
import { normalizeDraft, type Task, type TaskDraft } from './tasks'

type Contribution = { taskId: string }
type HistoryRecord = { id: number; at: number; count: number; starting?: true }
type WateredGrowth = { id: 'watered'; count: number }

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
  presentation!: EntityTable<WateredGrowth, 'id'>

  constructor(name = 'plotmark') {
    super(name)
    this.version(1).stores({ tasks: 'id', growth: 'taskId' })
    this.version(2)
      .stores({ history: '++id', presentation: 'id' })
      .upgrade(startGardenHistory)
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
          count,
          wateredCount: watered?.count ?? 0,
          record,
          previous: previous?.id,
          next: next?.id,
        }
      },
    )
  }

  observeGarden(revision: number | null) {
    return liveQuery(() => this.gardenSnapshot(revision))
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

        await this.tasks.update(id, { completion: null })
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
