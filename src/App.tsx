import { useCallback, useRef, useState } from 'react'
import { Garden } from './components/Garden'
import { Icon } from './components/Icon'
import { QuickAdd, TaskDialog, type DialogAction } from './components/TaskForms'
import { TaskRow } from './components/TaskRow'
import { completionMessage } from './garden'
import { useToday, useWorkspace, useWrite } from './hooks'
import { db } from './storage'
import { formatDate, groupTasks, type Task, type TaskView } from './tasks'

const views = {
  Open: ['No open tasks', 'Add a task to get started.'],
  Today: ['Nothing due today', 'Tasks due today or overdue appear here.'],
  Completed: ['No completed tasks', 'Finished tasks appear here.'],
} satisfies Record<TaskView, string[]>

type Feedback = { message: string; undo?: { id: string; token: string } }

export function App() {
  const [view, setView] = useState<TaskView>('Open')
  const [selectedBed, selectBed] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [dialog, setDialog] = useState<DialogAction | null>(null)
  const tasksHeading = useRef<HTMLHeadingElement>(null)
  const today = useToday()
  const { workspace, retry } = useWorkspace()
  const { pending, error, write } = useWrite()
  const grouped = workspace.data
    ? groupTasks(workspace.data.tasks, today)
    : null
  const ready = workspace.status === 'ready'
  const activeTasks = grouped?.[view] ?? []

  const focusTasks = useCallback(
    () => tasksHeading.current?.focus({ preventScroll: true }),
    [],
  )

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
      selectBed(null)
      setFeedback({
        message: completionMessage(result.count),
        undo: { id: task.id, token: result.token },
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

  return (
    <>
      <header className="masthead">
        <div className="shell masthead-inner">
          <div className="wordmark">
            <img
              src={`${import.meta.env.BASE_URL}sprout.svg`}
              alt=""
              width="34"
              height="34"
            />{' '}
            Plotmark
          </div>
          <span className="local-note">
            <Icon name="device" width="17" height="17" /> Stored in this browser
          </span>
          <a className="garden-jump" href="#garden">
            Garden <Icon name="down" width="16" height="16" />
          </a>
        </div>
      </header>
      <main className="shell workspace">
        <header className="workspace-heading">
          <div>
            <h1>Workspace</h1>
            <p>Finish tasks to grow your garden.</p>
          </div>
          <time dateTime={today} className="workspace-date">
            <Icon name="calendar" width="16" height="16" />
            {formatDate(today, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </time>
        </header>
        <div className="workspace-columns">
          <section className="panel tasks" aria-labelledby="tasks">
            <header className="panel-heading">
              <h2 id="tasks" ref={tasksHeading} tabIndex={-1}>
                <Icon name="list" /> Tasks
              </h2>
            </header>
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
                  {grouped && (
                    <span aria-hidden="true">{grouped[item].length}</span>
                  )}
                </button>
              ))}
            </div>
            {workspace.status === 'error' && (
              <div className="workspace-error" role="alert">
                <p>
                  <Icon name="warning" /> Couldn’t open browser storage. Check
                  whether this browser allows site storage, then try again.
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
              {feedback?.undo && (
                <button
                  id="undo-completion"
                  type="button"
                  className="text-button"
                  aria-disabled={pending || !ready}
                  onClick={() => {
                    if (ready && feedback.undo) undoCompletion(feedback.undo)
                  }}
                >
                  <Icon name="undo" width="16" height="16" /> Undo
                </button>
              )}
            </div>
            {workspace.status === 'opening' && (
              <p className="opening" role="status">
                Opening workspace…
              </p>
            )}
            {activeTasks.length > 0 ? (
              <ul className="task-list">
                {activeTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    disabled={!ready || pending}
                    changeStatus={changeStatus}
                    openDialog={setDialog}
                    onFocusFallback={focusTasks}
                  />
                ))}
              </ul>
            ) : (
              ready && (
                <div className="empty-state">
                  <div className="empty-icon">
                    <Icon
                      name={
                        view === 'Today'
                          ? 'calendar'
                          : view === 'Completed'
                            ? 'check'
                            : 'list'
                      }
                      width="25"
                      height="25"
                    />
                  </div>
                  <h3>{views[view][0]}</h3>
                  <p>{views[view][1]}</p>
                </div>
              )
            )}
          </section>
          <Garden
            count={workspace.data?.count}
            opening={workspace.status === 'opening'}
            selectedBed={selectedBed}
            selectBed={selectBed}
          />
        </div>
        <footer className="mobile-local">
          <Icon name="device" width="17" height="17" /> Stored in this browser
        </footer>
      </main>
      {dialog && (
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
            })
          }}
        />
      )}
    </>
  )
}
