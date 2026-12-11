import 'fake-indexeddb/auto'
import Dexie from 'dexie'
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
  it('schedules one recurring occurrence across tabs and after undo and re-completion', async () => {
    const second = new PlotmarkDatabase(db.name)
    try {
      const id = await db.addTask({
        ...draft,
        dueDate: '2099-01-31',
        repeat: 'monthly',
        priority: 'high',
      })
      const finishes = await Promise.all([
        db.completeTask(id),
        second.completeTask(id),
      ])
      const next = (await db.snapshot()).tasks.find((task) => task.id !== id)
      expect(next).toMatchObject({
        dueDate: '2099-02-28',
        repeatDay: 31,
        completion: null,
        priority: 'high',
      })
      expect(await second.reopenTask(id, finishes.find(Boolean)?.token)).toBe(
        true,
      )
      expect((await db.completeTask(id))?.count).toBe(1)
      expect(await db.tasks.count()).toBe(2)
      await db.completeTask(next!.id)
      expect(
        (await db.snapshot()).tasks.find((task) => !task.completion)?.dueDate,
      ).toBe('2099-03-31')
      expect(await db.growth.count()).toBe(2)
    } finally {
      second.close()
    }
  })

  it('rolls back the next occurrence when saving the completion fails', async () => {
    const id = await db.addTask({
      ...draft,
      dueDate: '2099-01-01',
      repeat: 'daily',
    })
    const fail = () => {
      throw new Error('Quota exceeded')
    }
    db.history.hook('creating', fail)
    try {
      await expect(db.completeTask(id)).rejects.toThrow('Quota exceeded')
      expect(await db.tasks.count()).toBe(1)
      expect(await db.growth.count()).toBe(0)
      expect((await db.tasks.get(id))?.completion).toBeNull()
    } finally {
      db.history.hook('creating').unsubscribe(fail)
    }
  })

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

describe('workspace backup', () => {
  it('restores tasks, dated history, presentation and retained contributions in one transaction', async () => {
    const deletedId = await db.addTask(draft)
    await db.completeTask(deletedId)
    const deleted = await db.deleteTask(deletedId)
    expect(await db.restoreTask(deleted!)).toBe(true)
    expect(await db.restoreTask(deleted!)).toBe(false)
    expect(await db.growth.count()).toBe(1)
    await db.deleteTask(deletedId)
    const existingId = await db.addTask({ ...draft, priority: 'low' })
    await db.completeTask(existingId)
    await db.waterNewGrowth()
    const backup = await db.exportWorkspace()
    await db.addTask({ ...draft, title: 'Added after export' })
    await db.restoreWorkspace(JSON.parse(JSON.stringify(backup)))
    expect(await db.exportWorkspace()).toEqual(backup)
    expect(await db.growth.get(deletedId)).toBeTruthy()
    const newId = await db.addTask(draft)
    expect((await db.completeTask(newId))?.count).toBe(3)
    expect((await db.history.orderBy('id').last())!.id).toBeGreaterThan(
      backup.history.at(-1)!.id,
    )
  })

  it('rejects invalid or inconsistent imports and leaves the current workspace intact', async () => {
    const id = await db.addTask(draft)
    await db.completeTask(id)
    const backup = await db.exportWorkspace()
    expect(() => db.restoreWorkspace({ ...backup, version: 2 })).toThrow(
      'supported',
    )
    expect(() =>
      db.restoreWorkspace({
        ...backup,
        history: [backup.history[0], backup.history[0]],
      }),
    ).toThrow('duplicate')
    expect(() =>
      db.restoreWorkspace({
        ...backup,
        tasks: [{ ...backup.tasks[0], dueDate: '2026-02-30' }],
      }),
    ).toThrow('invalid')
    expect(() => db.restoreWorkspace({ ...backup, growth: [] })).toThrow(
      'inconsistent',
    )
    expect(await db.exportWorkspace()).toEqual(backup)
    const fail = () => {
      throw new DOMException('Storage quota exceeded', 'QuotaExceededError')
    }
    db.tasks.hook('creating', fail)
    try {
      await expect(db.restoreWorkspace(backup)).rejects.toMatchObject({
        name: 'QuotaExceededError',
      })
      expect(await db.exportWorkspace()).toEqual(backup)
    } finally {
      db.tasks.hook('creating').unsubscribe(fail)
    }
  })

  it('reports a damaged record and allows a backup for recovery', async () => {
    const id = await db.addTask(draft)
    await db.tasks.update(id, { dueDate: '2026-02-30' })
    await expect(db.snapshot()).rejects.toThrow('Invalid stored task record')
    expect((await db.exportWorkspace()).tasks[0].dueDate).toBe('2026-02-30')
  })
})

describe('garden history', () => {
  it('keeps the production tasks and ledger, including retained growth, as the starting state', async () => {
    const legacy = new Dexie(db.name)
    legacy.version(1).stores({ tasks: 'id', growth: 'taskId' })
    const openTask = { ...draft, id: 'open', createdAt: 1, completion: null }
    const completedTask = {
      ...draft,
      id: 'completed',
      createdAt: 2,
      completion: { at: 3, token: 'legacy-completion' },
    }
    await legacy.table('tasks').bulkAdd([openTask, completedTask])
    await legacy
      .table('growth')
      .bulkAdd([{ taskId: completedTask.id }, { taskId: 'deleted' }])
    legacy.close()

    expect(await db.snapshot()).toEqual({
      tasks: [completedTask, openTask],
      count: 2,
    })
    const initial = await db.history.toArray()
    expect(initial).toEqual([
      { id: 1, at: expect.any(Number), count: 2, starting: true },
    ])
    expect(await db.waterNewGrowth()).toBeNull()

    await db.completeTask(openTask.id)
    await db.reopenTask(completedTask.id)
    await db.completeTask(completedTask.id)
    await db.deleteTask(completedTask.id)
    const history = await db.history.toArray()
    expect(history.map(({ count }) => count)).toEqual([2, 3, 2, 3])
    expect(
      history
        .slice(1)
        .every(
          (record) => Object.keys(record).sort().join(',') === 'at,count,id',
        ),
    ).toBe(true)
    expect((await db.gardenSnapshot(initial[0].id)).next).toBe(history[1].id)
    expect((await db.gardenSnapshot(history[2].id)).previous).toBe(
      history[1].id,
    )
    expect(await db.tasks.get(completedTask.id)).toBeUndefined()
    expect(await db.growth.get('deleted')).toEqual({ taskId: 'deleted' })
    db.close({ disableAutoOpen: false })
    expect((await db.gardenSnapshot()).count).toBe(3)
    expect(await db.history.toArray()).toEqual(history)
  })

  it('rolls back a task change and its growth if recording the history fails', async () => {
    const id = await db.addTask(draft)
    const fail = () => {
      throw new Error('History write failed')
    }
    db.history.hook('creating', fail)
    await expect(db.completeTask(id)).rejects.toThrow('History write failed')
    expect((await db.tasks.get(id))?.completion).toBeNull()
    expect(await db.growth.count()).toBe(0)
    expect(await db.history.count()).toBe(1)
    db.history.hook('creating').unsubscribe(fail)
    expect((await db.completeTask(id))?.count).toBe(1)
    await db.waterNewGrowth()
    db.history.hook('creating', fail)
    await expect(db.reopenTask(id)).rejects.toThrow('History write failed')
    expect(await db.gardenSnapshot()).toMatchObject({
      count: 1,
      wateredCount: 1,
    })
    expect((await db.tasks.get(id))?.completion).toBeTruthy()
    expect(await db.history.count()).toBe(2)
    db.history.hook('creating').unsubscribe(fail)
  })

  it('waters a batch once across connections and can water restored growth again', async () => {
    const other = new PlotmarkDatabase(db.name)
    try {
      const id = await db.addTask(draft)
      const shared = await Promise.all([
        db.completeTask(id),
        other.completeTask(id),
      ])
      expect(shared.filter(Boolean)).toHaveLength(1)
      const id2 = await db.addTask(draft)
      await db.completeTask(id2)
      const results = await Promise.all([
        db.waterNewGrowth(),
        other.waterNewGrowth(),
      ])
      expect(results.filter(Boolean)).toEqual([{ from: 0, to: 2 }])
      expect(await db.history.count()).toBe(3)
      await other.reopenTask(id)
      await db.completeTask(id)
      expect(await other.waterNewGrowth()).toEqual({ from: 1, to: 2 })
      expect(await db.waterNewGrowth()).toBeNull()
      expect(await db.history.count()).toBe(5)
    } finally {
      other.close()
    }
  })
})

it('enforces the active pin limit across tabs and safely restores pins on reopen', async () => {
  const other = new PlotmarkDatabase(db.name)
  try {
    const ids = await Promise.all(
      Array.from({ length: 4 }, () => db.addTask(draft)),
    )
    const results = await Promise.all(
      ids.map((id, index) => (index % 2 ? other : db).setPinned(id, true)),
    )
    expect(results.filter((result) => result === 'pinned')).toHaveLength(3)
    const pinned = ids[results.indexOf('pinned')]
    const unpinned = ids[results.indexOf('full')]
    const completion = await db.completeTask(pinned)
    expect(await other.reopenTask(pinned, completion?.token)).toBe(true)
    expect((await db.tasks.get(pinned))?.pinnedAt).toEqual(expect.any(Number))
    await db.completeTask(pinned)
    expect(await other.setPinned(unpinned, true)).toBe('pinned')
    await db.reopenTask(pinned)
    expect((await db.tasks.get(pinned))?.pinnedAt).toBeNull()
    expect(await db.growth.count()).toBe(0)
  } finally {
    other.close()
  }
})

it('indexes the v1.1 timeline without changing saved tasks or watered growth', async () => {
  const legacy = new Dexie(db.name)
  legacy.version(1).stores({ tasks: 'id', growth: 'taskId' })
  legacy.version(2).stores({ history: '++id', presentation: 'id' })
  const task = {
    ...draft,
    id: 'saved',
    createdAt: 1,
    completion: { at: 11, token: 'saved-completion' },
  }
  const states = [
    { id: 1, at: 10, count: 0, starting: true },
    { id: 2, at: 11, count: 1 },
    { id: 3, at: 12, count: 2 },
  ]
  await legacy.table('tasks').add(task)
  await legacy
    .table('growth')
    .bulkAdd([{ taskId: task.id }, { taskId: 'deleted' }])
  await legacy.table('history').bulkAdd(states)
  await legacy.table('presentation').add({ id: 'watered', count: 1 })
  legacy.close()

  await expect(db.snapshot()).resolves.toEqual({ tasks: [task], count: 2 })
  await expect(db.history.orderBy('at').toArray()).resolves.toEqual(states)
  await expect(db.gardenSnapshot(2)).resolves.toMatchObject({
    count: 2,
    wateredCount: 1,
    record: states[1],
  })
})

it('claims earned discoveries once across tabs without changing the ledger', async () => {
  const id = await db.addTask(draft)
  await db.completeTask(id)
  const other = new PlotmarkDatabase(db.name)
  const candidates = [
    { id: 'first', at: 1 },
    { id: 'future', at: 2 },
  ]
  try {
    const results = await Promise.all([
      db.claimArrivals(candidates),
      other.claimArrivals(candidates),
    ])
    expect(results.flat()).toEqual(['first'])
    await db.reopenTask(id)
    expect(await db.claimArrivals(candidates)).toEqual([])
    await db.completeTask(id)
    expect(await other.claimArrivals(candidates)).toEqual([])
    expect(await db.growth.count()).toBe(1)
  } finally {
    other.close()
  }
})
