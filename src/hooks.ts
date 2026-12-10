import type { Observable } from 'dexie'
import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from './storage'
import { localDate, untilNextDay } from './tasks'

type Snapshot<T> =
  { status: 'opening' | 'error'; data?: T } | { status: 'ready'; data: T }

function useSnapshot<T>(query: () => Observable<T>) {
  const [snapshot, setSnapshot] = useState<Snapshot<T>>({ status: 'opening' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const subscription = query().subscribe({
      next: (data) => setSnapshot({ status: 'ready', data }),
      error: () => setSnapshot(({ data }) => ({ status: 'error', data })),
    })
    return () => subscription.unsubscribe()
  }, [attempt, query])

  function retry() {
    db.close({ disableAutoOpen: false })
    setSnapshot(({ data }) => ({ status: 'opening', data }))
    setAttempt((previous) => previous + 1)
  }

  return { snapshot, retry }
}

const observeWorkspace = () => db.observe()

export function useWorkspace() {
  const { snapshot: workspace, retry } = useSnapshot(observeWorkspace)
  return { workspace, retry }
}

export function useGarden(revision: number | null) {
  const query = useCallback(() => db.observeGarden(revision), [revision])
  return useSnapshot(query)
}

export function useToday() {
  const [today, setToday] = useState(() => localDate())

  useEffect(() => {
    let timer: number
    function update() {
      window.clearTimeout(timer)
      const now = new Date()
      setToday(localDate(now))
      timer = window.setTimeout(update, Math.min(untilNextDay(now), 60_000))
    }

    update()
    window.addEventListener('focus', update)
    window.addEventListener('pageshow', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', update)
      window.removeEventListener('pageshow', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  return today
}

export function useWrite() {
  const lock = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function write(action: () => Promise<void>, failureMessage: string) {
    if (lock.current) return
    lock.current = true
    setPending(true)
    setError('')
    try {
      await action()
    } catch {
      setError(failureMessage)
    } finally {
      lock.current = false
      setPending(false)
    }
  }

  return { pending, error, setError, write }
}
