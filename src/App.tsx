import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Garden, type GardenReading } from './components/Garden'
import { BackupDialog } from './components/BackupDialog'
import { Journey } from './components/Journey'
import { destination, type Destination } from './regions'
import { Icon } from './components/Icon'
import { Progress } from './components/Progress'
import { QuickAdd, TaskDialog, type DialogAction } from './components/TaskForms'
import { TaskRow } from './components/TaskRow'
import { TaskCalendar } from './components/TaskCalendar'
import { TaskSearch } from './components/TaskSearch'
import { completionMessage } from './garden'
import { forestArrival } from './forest'
import { discoveryAt, type SiteId } from './world-progress'
import { useToday, useWorkspace, useWrite } from './hooks'
import { db } from './storage'
import {
  formatDate,
  groupTasks,
  isPinned,
  type Priority,
  type Task,
  type TaskView,
} from './tasks'

const views = {
  Open: ['No open tasks', 'Add a task when you have something to do.'],
  Today: ['Nothing due today', 'Tasks due today or overdue appear here.'],
  Upcoming: ['No upcoming tasks', 'Tasks with a future due date appear here.'],
  Completed: ['No completed tasks', 'Finished tasks appear here.'],
  Calendar: ['No tasks due', 'Tasks due on the selected date appear here.'],
} satisfies Record<TaskView, string[]>

const pages = [
  { id: 'tasks', label: 'Tasks' },
  { id: 'garden', label: 'Garden' },
  { id: 'progress', label: 'Progress' },
] as const

type Feedback = {
  message: string
  undo?: { id: string; token: string }
  deleted?: Task
  discovery?: SiteId
}
const appearances = ['system', 'light', 'dark'] as const
type Appearance = (typeof appearances)[number]

function savedAppearance(): Appearance {
  try {
    const value = localStorage.getItem('plotmark-appearance')
    if (value === 'light' || value === 'dark') return value
  } catch {
    // The live session can still use any of the appearances.
  }
  return 'system'
}
type TaskFocus = { id: string; pinned?: boolean }

export function App() {
  const [appearance, setAppearance] = useState(savedAppearance)
  const [location, setLocation] = useState(() => window.location.hash)
  const [path, query] = location.slice(2).split('?')
  const page = path === 'garden' || path === 'progress' ? path : 'tasks'
  const previousLocation = useRef(location)
  const params = new URLSearchParams(query)
  const state = Number(params.get('state'))
  const selectedDate = params.get('date')
  const [view, setView] = useState<TaskView>('Open')
  const [priority, setPriority] = useState<Priority | ''>('')
  const [calendarDate, setCalendarDate] = useState<string | null>(null)
  const [backupOpen, setBackupOpen] = useState(false)
  const dataButton = useRef<HTMLButtonElement>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pinNotice, setPinNotice] = useState<{
    message: string
    visible: boolean
  } | null>(null)
  const [dialog, setDialog] = useState<DialogAction | null>(null)
  const [journeyOpen, setJourneyOpen] = useState(false)
  const journeyButton = useRef<HTMLButtonElement>(null)
  const [reading, setReading] = useState<{
    route: string
    data: GardenReading
  } | null>(null)
  const showGardenReading = useCallback(
    (data: GardenReading) => setReading({ route: location, data }),
    [location],
  )
  const gardenReading =
    page === 'garden' && reading?.route === location ? reading.data : null
  const [searchOpen, setSearchOpen] = useState(false)
  const searchReturn = useRef<HTMLElement | null>(null)
  const [taskFocus, setTaskFocus] = useState<TaskFocus | null>(null)
  const handledFocus = useRef<TaskFocus | null>(null)
  const tasksHeading = useRef<HTMLHeadingElement>(null)
  const today = useToday()
  const { workspace, retry } = useWorkspace()
  const { pending, error, write } = useWrite()
  const grouped = useMemo(
    () => workspace.data && groupTasks(workspace.data.tasks, today),
    [workspace.data, today],
  )
  const ready = workspace.status === 'ready'
  const agendaDate = calendarDate ?? today
  const calendarTasks =
    view === 'Calendar' && grouped
      ? [...grouped.Open, ...grouped.Completed].filter(matchesPriority)
      : []
  const activeTasks =
    view === 'Calendar'
      ? calendarTasks.filter((task) => task.dueDate === agendaDate)
      : (grouped?.[view].filter(matchesPriority) ?? [])
  const pinned = activeTasks
    .filter(isPinned)
    .sort((a, b) => a.pinnedAt! - b.pinnedAt!)
  const unpinned = activeTasks.filter((task) => !isPinned(task))

  function matchesPriority(task: Task) {
    return !priority || (task.priority ?? 'normal') === priority
  }

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.appearance = appearance
    try {
      localStorage.setItem('plotmark-appearance', appearance)
    } catch {
      // The document still reflects the selected appearance.
    }
  }, [appearance])

  const focusTasks = useCallback(
    () => tasksHeading.current?.focus({ preventScroll: true }),
    [],
  )

  useEffect(() => {
    function navigate() {
      setDialog(null)
      setLocation(window.location.hash)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.isComposing || dialog || journeyOpen || backupOpen) return
      if (
        (event.metaKey || event.ctrlKey) &&
        event.altKey &&
        event.code === 'KeyN' &&
        !searchOpen
      ) {
        event.preventDefault()
        const target = '#/tasks'
        setView('Open')
        if (window.location.hash !== target)
          window.history.pushState(null, '', target)
        setLocation(target)
        requestAnimationFrame(() =>
          document.getElementById('new-task-title')?.focus(),
        )
        return
      }
      if ((!event.metaKey && !event.ctrlKey) || event.key.toLowerCase() !== 'k')
        return
      event.preventDefault()
      if (searchOpen) return
      searchReturn.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
      setSearchOpen(true)
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [dialog, journeyOpen, searchOpen, backupOpen])

  useLayoutEffect(() => {
    if (previousLocation.current !== location) {
      previousLocation.current = location
      document.getElementById(page)?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
    if (page !== 'tasks' || !taskFocus || taskFocus === handledFocus.current)
      return
    const row = document.getElementById('task-' + taskFocus.id)
    const task = workspace.data?.tasks.find(({ id }) => id === taskFocus.id)
    if (
      !row ||
      !task ||
      (taskFocus.pinned !== undefined && isPinned(task) !== taskFocus.pinned)
    )
      return
    const target =
      taskFocus.pinned === undefined
        ? row
        : row.querySelector<HTMLElement>('[data-task-menu]')
    target?.focus({ preventScroll: true })
    row.scrollIntoView({ block: 'nearest' })
    handledFocus.current = taskFocus
  }, [location, page, taskFocus, view, workspace.data])

  function visitJourney(place: Destination) {
    setJourneyOpen(false)
    const target = new URLSearchParams({ region: place })
    if (
      gardenReading?.revision !== null &&
      gardenReading?.revision !== undefined
    ) {
      target.set('state', String(gardenReading.revision))
      if (gardenReading.date) target.set('date', gardenReading.date)
    }
    const url = '#/garden?' + target
    if (window.location.hash === url)
      document.getElementById('garden')?.focus({ preventScroll: true })
    else {
      window.location.hash = url
      setLocation(url)
    }
  }

  function chooseTask(task: Task) {
    setSearchOpen(false)
    setPriority('')
    setView(task.completion ? 'Completed' : 'Open')
    setTaskFocus({ id: task.id })
    const taskLocation = window.location.hash ? '#/tasks' : ''
    if (window.location.hash !== taskLocation)
      window.location.hash = taskLocation
    // Commit the route, view, and focus target in the same React update.
    setLocation(taskLocation)
  }

  function changePin(task: Task) {
    void write(async () => {
      const result = await db.setPinned(task.id, !isPinned(task))
      const messages = {
        pinned: 'Added to Up next.',
        unpinned: 'Removed from Up next.',
        full: 'Up next is full. Unpin one of its three tasks first.',
        unavailable: 'This task is no longer open.',
      }
      setPinNotice({
        message: messages[result],
        visible: result === 'full' || result === 'unavailable',
      })
      if (result === 'pinned' || result === 'unpinned')
        setTaskFocus({ id: task.id, pinned: result === 'pinned' })
    }, 'Couldn’t update Up next. Try again.')
  }

  function changeStatus(task: Task) {
    if (task.completion) {
      void write(async () => {
        if (await db.reopenTask(task.id))
          setFeedback({ message: 'Task reopened. Its growth was removed.' })
      }, 'Couldn’t reopen the task. Try its reopen button again.')
      return
    }

    void write(async () => {
      const result = await db.completeTask(task.id)
      if (!result) return
      const arrival = forestArrival(result.count - 1, result.count)
      const discovery = discoveryAt(result.count)
      setFeedback({
        message: discovery
          ? `Task completed. New discovery: ${discovery.name}.`
          : arrival
            ? `Task completed. ${arrival}`
            : completionMessage(result.count),
        undo: { id: task.id, token: result.token },
        discovery: discovery?.id,
      })
    }, 'Couldn’t complete the task. Try its completion button again.')
  }

  function undoCompletion(undo: NonNullable<Feedback['undo']>) {
    void write(async () => {
      const changed = await db.reopenTask(undo.id, undo.token)
      setFeedback({
        message: changed
          ? 'Completion undone. Its growth was removed.'
          : 'This completion has already changed.',
      })
      if (document.activeElement?.id === 'undo-completion') focusTasks()
    }, 'Couldn’t undo the completion. Try Undo again.')
  }

  function undoDeletion(task: Task) {
    void write(async () => {
      const restored = await db.restoreTask(task)
      setFeedback({
        message: restored ? 'Task restored.' : 'This task has already changed.',
      })
      if (restored) setTaskFocus({ id: task.id })
      if (document.activeElement?.id === 'undo-completion') focusTasks()
    }, 'Couldn’t restore the task. Try Undo again.')
  }

  function closeBackup() {
    setBackupOpen(false)
    requestAnimationFrame(() => dataButton.current?.focus())
  }

  function renderRows(tasks: Task[]) {
    return (
      <ul className="task-list">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            today={today}
            disabled={!ready || pending}
            changeStatus={changeStatus}
            changePin={changePin}
            openDialog={setDialog}
            onFocusFallback={focusTasks}
          />
        ))}
      </ul>
    )
  }

  return (
    <div className="app-shell" data-page={page}>
      <header className="top-navigation">
        <nav className="primary-nav" aria-label="Workspace">
          {pages.map(({ id, label }) => (
            <a
              key={id}
              href={`#/${id}`}
              aria-current={page === id ? 'page' : undefined}
            >
              {label}
            </a>
          ))}
          <button
            type="button"
            className="icon-button nav-search"
            aria-label="Search tasks"
            aria-keyshortcuts="Meta+K Control+K"
            onClick={(event) => {
              searchReturn.current = event.currentTarget
              setSearchOpen(true)
            }}
          >
            <Icon name="search" />
          </button>
          <button
            ref={journeyButton}
            type="button"
            className="icon-button journey-open"
            aria-label="Journey"
            aria-haspopup="dialog"
            onClick={() => setJourneyOpen(true)}
          >
            <span aria-hidden="true">ⓘ</span>
          </button>
          <details
            className="appearance-menu"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.currentTarget.open = false
                event.currentTarget.querySelector('summary')?.focus()
              }
            }}
          >
            <summary className="icon-button" aria-label="Appearance">
              <span aria-hidden="true">◐</span>
            </summary>
            <div
              className="appearance-options"
              role="group"
              aria-label="Interface appearance"
            >
              {appearances.map((mode) => (
                <button
                  className="text-button"
                  aria-pressed={appearance === mode}
                  key={mode}
                  type="button"
                  onClick={(event) => {
                    setAppearance(mode)
                    const details = event.currentTarget.closest('details')
                    if (details) details.open = false
                    details?.querySelector('summary')?.focus()
                  }}
                >
                  {mode}
                </button>
              ))}
            </div>
          </details>
        </nav>
      </header>
      <main className={`workspace workspace-${page}`}>
        <div hidden={page !== 'tasks'}>
          <header className="workspace-heading tasks-heading">
            <div>
              <h1 id="tasks" ref={tasksHeading} tabIndex={-1}>
                Tasks
              </h1>
              <time dateTime={today} className="workspace-date">
                {formatDate(today, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
              </time>
            </div>
            <button
              ref={dataButton}
              type="button"
              className="text-button workspace-data"
              aria-haspopup="dialog"
              onClick={() => setBackupOpen(true)}
            >
              Workspace data
            </button>
          </header>
          <section className="tasks" aria-labelledby="tasks">
            {!online && (
              <p role="status" className="offline-note">
                Offline · Changes are saved in this browser.
              </p>
            )}
            <QuickAdd disabled={!ready} onAdd={() => setView('Open')} />
            <div className="view-switcher" role="group" aria-label="Task views">
              {(Object.keys(views) as TaskView[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={view === item}
                  aria-label={item}
                  onClick={() => setView(item)}
                >
                  {item}
                  {grouped && item !== 'Calendar' && (
                    <span aria-hidden="true">
                      {grouped[item].filter(matchesPriority).length}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {page === 'tasks' &&
            (grouped?.Open.length || grouped?.Completed.length || priority) ? (
              <label className="priority-filter">
                Priority
                <select
                  value={priority}
                  onChange={(event) =>
                    setPriority(event.target.value as Priority | '')
                  }
                >
                  <option value="">All priorities</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
              </label>
            ) : null}
            {workspace.status === 'error' && (
              <div className="workspace-error" role="alert">
                <p>
                  <Icon name="warning" /> Couldn’t open browser storage. Check
                  whether this browser allows site storage, then try again. Use
                  Workspace data to export a copy for recovery if records are
                  damaged.
                </p>
                <button
                  type="button"
                  className="button secondary"
                  onClick={retry}
                >
                  Try again
                </button>
              </div>
            )}
            {error && (
              <p className="row-error form-error" role="alert">
                {error}
              </p>
            )}
            <div className={feedback ? 'feedback' : 'feedback is-empty'}>
              <p role="status" aria-atomic="true">
                {feedback?.message}
              </p>
              {feedback?.discovery && (
                <a
                  className="text-button"
                  href={`#/garden?region=site:${feedback.discovery}`}
                >
                  Visit
                </a>
              )}
              {(feedback?.undo || feedback?.deleted) && (
                <button
                  id="undo-completion"
                  type="button"
                  className="text-button"
                  aria-disabled={pending || !ready}
                  onClick={() => {
                    if (ready && feedback.undo) undoCompletion(feedback.undo)
                    if (ready && feedback.deleted)
                      undoDeletion(feedback.deleted)
                  }}
                >
                  <Icon name="undo" width="16" height="16" /> Undo
                </button>
              )}
            </div>
            <p
              className={pinNotice?.visible ? 'form-error' : 'visually-hidden'}
              aria-live="polite"
            >
              {pinNotice?.message}
            </p>
            {workspace.status === 'opening' && (
              <p className="opening" role="status">
                Opening workspace…
              </p>
            )}
            {page === 'tasks' && view === 'Calendar' && (
              <TaskCalendar
                date={agendaDate}
                today={today}
                tasks={calendarTasks}
                select={setCalendarDate}
              />
            )}
            {page === 'tasks' && pinned.length > 0 && (
              <section className="pinned-tasks" aria-labelledby="up-next">
                <h2 id="up-next">
                  <Icon name="pin" width="15" height="15" /> Up next
                </h2>
                {renderRows(pinned)}
              </section>
            )}
            {page === 'tasks' && unpinned.length > 0 && renderRows(unpinned)}
            {ready && activeTasks.length === 0 && (
              <div className="empty-state">
                <h2>{priority ? 'No matching tasks' : views[view][0]}</h2>
                <p>
                  {priority
                    ? 'Choose another priority to see more tasks.'
                    : views[view][1]}
                </p>
              </div>
            )}
          </section>
        </div>
        {page === 'garden' && (
          <>
            <header className="workspace-heading visually-hidden">
              <h1 id="garden" tabIndex={-1}>
                Garden
              </h1>
            </header>
            <Garden
              key={location}
              initialDestination={destination(params.get('region'))}
              onReading={showGardenReading}
              suspended={journeyOpen}
              initialRevision={
                Number.isSafeInteger(state) && state > 0 ? state : null
              }
              initialDate={
                selectedDate &&
                /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) &&
                !Number.isNaN(Date.parse(selectedDate))
                  ? selectedDate
                  : null
              }
            />
          </>
        )}
        {page === 'progress' && <Progress today={today} />}
      </main>
      {journeyOpen && (
        <Journey
          count={gardenReading?.count ?? workspace.data?.count ?? 0}
          onVisit={visitJourney}
          onClose={() => {
            setJourneyOpen(false)
            requestAnimationFrame(() =>
              journeyButton.current?.focus({ preventScroll: true }),
            )
          }}
        />
      )}
      {searchOpen && (
        <TaskSearch
          tasks={[...(grouped?.Open ?? []), ...(grouped?.Completed ?? [])]}
          onChoose={chooseTask}
          onDismiss={() => {
            setSearchOpen(false)
            if (
              searchReturn.current?.getClientRects().length &&
              searchReturn.current !== document.body
            )
              searchReturn.current.focus({ preventScroll: true })
            else document.getElementById(page)?.focus({ preventScroll: true })
          }}
        />
      )}
      {page === 'tasks' && dialog && (
        <TaskDialog
          action={dialog}
          onClose={(opener) => {
            setDialog(null)
            if (opener.isConnected) opener.focus()
            else focusTasks()
          }}
          onDeleted={(task) => {
            setFeedback({
              message: task.completion
                ? 'Task deleted. Its growth was kept.'
                : 'Task deleted.',
              deleted: task,
            })
          }}
        />
      )}
      {backupOpen && (
        <BackupDialog
          onClose={closeBackup}
          onRestore={() => {
            closeBackup()
            setFeedback({ message: 'Workspace restored.' })
            setPriority('')
            setView('Open')
            if (workspace.status === 'error') retry()
          }}
        />
      )}
    </div>
  )
}
