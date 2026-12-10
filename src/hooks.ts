import { useEffect, useRef, useState } from 'react'
import { db, type WorkspaceSnapshot } from './storage'
import { localDate, untilNextDay } from './tasks'

type Workspace =
  | { status: 'opening' | 'error'; data?: WorkspaceSnapshot }
  | { status: 'ready'; data: WorkspaceSnapshot }

export function useWorkspace() {
  const [workspace, setWorkspace] = useState<Workspace>({ status: 'opening' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const subscription = db.observe().subscribe({
      next: (data) => setWorkspace({ status: 'ready', data }),
      error: () => setWorkspace(({ data }) => ({ status: 'error', data })),
    })
    return () => subscription.unsubscribe()
  }, [attempt])

  function retry() {
    db.close({ disableAutoOpen: false })
    setWorkspace(({ data }) => ({ status: 'opening', data }))
    setAttempt((previous) => previous + 1)
  }

  return { workspace, retry }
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
