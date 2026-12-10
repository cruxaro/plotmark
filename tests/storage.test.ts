import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PlotmarkDatabase } from '../src/storage'

let db: PlotmarkDatabase
const draft = { title: 'Prune the rosemary', dueDate: null }

beforeEach(() => {
  db = new PlotmarkDatabase(`plotmark-test-${crypto.randomUUID()}`)
})

afterEach(async () => {
  await db.delete()
})

describe('completion transactions', () => {
  it('serializes concurrent completions and ignores stale undo tokens', async () => {
    const second = new PlotmarkDatabase(db.name)
    try {
      const id = await db.addTask(draft)
      const completions = await Promise.all([
        db.completeTask(id),
        second.completeTask(id),
      ])
      const changed = completions.filter((value) => value !== null)
      expect(changed).toHaveLength(1)
      expect(changed[0].count).toBe(1)
      const firstToken = changed[0].token
      expect(await db.reopenTask(id, firstToken)).toBe(true)
      const restored = await second.completeTask(id)
      expect(restored?.count).toBe(1)
      expect(await db.reopenTask(id, firstToken)).toBe(false)
      expect(await second.growth.count()).toBe(1)
    } finally {
      second.close()
    }
  })

  it('retains only a task ID after deleting a completed task, including on reload', async () => {
    const completed = await db.addTask(draft)
    const open = await db.addTask({ title: 'Undated', dueDate: null })
    await db.completeTask(completed)
    await db.deleteTask(open)
    await db.deleteTask(completed)
    db.close({ disableAutoOpen: false })
    expect(await db.snapshot()).toEqual({ tasks: [], count: 1 })
    expect(await db.growth.toArray()).toEqual([{ taskId: completed }])
  })

  it('rolls back the task update if writing its contribution fails', async () => {
    const id = await db.addTask(draft)
    await db.growth.add({ taskId: id })
    await expect(db.completeTask(id)).rejects.toMatchObject({
      name: 'ConstraintError',
    })
    expect((await db.tasks.get(id))?.completion).toBeNull()
    expect(await db.growth.toArray()).toEqual([{ taskId: id }])
  })

  it('keeps concurrent delete and completion consistent in either order', async () => {
    const removedFirst = await db.addTask(draft)
    const completedFirst = await db.addTask(draft)
    await Promise.all([
      db.deleteTask(removedFirst),
      db.completeTask(removedFirst),
    ])
    await Promise.all([
      db.completeTask(completedFirst),
      db.deleteTask(completedFirst),
    ])
    expect(await db.snapshot()).toEqual({ tasks: [], count: 1 })
    expect(await db.growth.toArray()).toEqual([{ taskId: completedFirst }])
  })
})
