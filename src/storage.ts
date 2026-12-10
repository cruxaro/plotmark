import Dexie, { liveQuery, type EntityTable } from 'dexie'
import { normalizeDraft, type Task, type TaskDraft } from './tasks'

type Contribution = { taskId: string }

export class PlotmarkDatabase extends Dexie {
  tasks!: EntityTable<Task, 'id'>
  growth!: EntityTable<Contribution, 'taskId'>

  constructor(name = 'plotmark') {
    super(name)
    this.version(1).stores({ tasks: 'id', growth: 'taskId' })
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
    return this.transaction('rw', this.tasks, this.growth, async () => {
      const task = await this.tasks.get(id)
      if (!task || task.completion) return null

      const token = crypto.randomUUID()
      await this.tasks.update(id, { completion: { at: Date.now(), token } })
      await this.growth.add({ taskId: id })
      return { token, count: await this.growth.count() }
    })
  }

  reopenTask(id: string, expectedToken?: string) {
    return this.transaction('rw', this.tasks, this.growth, async () => {
      const task = await this.tasks.get(id)
      if (
        !task?.completion ||
        (expectedToken && task.completion.token !== expectedToken)
      ) {
        return false
      }

      await this.tasks.update(id, { completion: null })
      await this.growth.delete(id)
      return true
    })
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

export type WorkspaceSnapshot = Awaited<
  ReturnType<PlotmarkDatabase['snapshot']>
>
export const db = new PlotmarkDatabase()
