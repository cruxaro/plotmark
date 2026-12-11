import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { useWrite } from '../hooks'
import { db } from '../storage'
import {
  MAX_TITLE_LENGTH,
  priorities,
  repeats,
  type Priority,
  type Repeat,
  type Task,
  type TaskDraft,
} from '../tasks'
import { Icon } from './Icon'

function DateField({
  value,
  readOnly,
  onChange,
  compact = false,
}: {
  value: string
  readOnly: boolean
  onChange: (value: string) => void
  compact?: boolean
}) {
  return (
    <label className={compact ? 'date-field quick-date' : 'date-field'}>
      <span className="date-label">Due date</span>
      <span className="date-editor" data-empty={!value}>
        <input
          type="date"
          aria-label="Due date (optional)"
          min="0001-01-01"
          max="9999-12-31"
          value={value}
          readOnly={readOnly}
          onChange={(event) => onChange(event.target.value)}
        />
        {!value && (
          <span className="date-placeholder" aria-hidden="true">
            Optional
          </span>
        )}
        <Icon name="calendar" width="16" height="16" />
      </span>
    </label>
  )
}

export function QuickAdd({
  disabled,
  onAdd,
}: {
  disabled: boolean
  onAdd: () => void
}) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const titleInput = useRef<HTMLInputElement>(null)
  const { pending, error, setError, write } = useWrite()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    if (!title.trim()) {
      setError('Enter a task title.')
      titleInput.current?.focus()
      return
    }
    void write(async () => {
      await db.addTask({ title, dueDate: date || null })
      setTitle('')
      setDate('')
      onAdd()
    }, 'Couldn’t add the task. Your draft is still here. Try Add again.')
  }

  return (
    <form className="quick-add" onSubmit={submit} aria-label="Add a task">
      <div className="quick-fields">
        <input
          ref={titleInput}
          id="new-task-title"
          type="text"
          aria-label="New task title"
          placeholder="Add a task…"
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          readOnly={pending}
          onChange={(event) => setTitle(event.target.value)}
        />
        <DateField compact value={date} readOnly={pending} onChange={setDate} />
        <button
          type="submit"
          className="button primary"
          aria-disabled={pending || disabled}
        >
          <Icon name="plus" /> Add
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export type DialogAction = {
  kind: 'edit' | 'delete'
  task: Task
  opener: HTMLButtonElement
}

export function cycleDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey)
    return
  const controls = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled)',
    ),
  ].filter(
    (control) => control.tabIndex >= 0 && control.getClientRects().length > 0,
  )
  if (!controls.length) return
  event.preventDefault()
  const current = controls.indexOf(document.activeElement as HTMLElement)
  const next =
    current < 0
      ? event.shiftKey
        ? controls.length - 1
        : 0
      : (current + (event.shiftKey ? -1 : 1) + controls.length) %
        controls.length
  controls[next].focus()
}

export function TaskDialog({
  action,
  onClose,
  onDeleted,
}: {
  action: DialogAction
  onClose: (opener: HTMLButtonElement) => void
  onDeleted: (task: Task) => void
}) {
  const { kind, task, opener } = action
  const dialog = useRef<HTMLDialogElement>(null)
  const initialFocus = useRef<HTMLElement>(null)
  const [draft, setDraft] = useState<TaskDraft>({
    title: task.title,
    dueDate: task.dueDate,
    priority: task.priority ?? 'normal',
    repeat: task.repeat ?? null,
  })
  const { pending, error, setError, write } = useWrite()
  const id = useId()

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    initialFocus.current?.focus()
    return () => {
      if (element.open) element.close()
    }
  }, [])

  function close() {
    dialog.current?.close()
    onClose(opener)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (kind === 'edit' && !draft.title.trim()) {
      setError('Enter a task title.')
      initialFocus.current?.focus()
      return
    }
    if (kind === 'edit' && draft.repeat && !draft.dueDate) {
      setError('Repeating tasks need a due date.')
      dialog.current
        ?.querySelector<HTMLInputElement>('input[type="date"]')
        ?.focus()
      return
    }

    void write(
      async () => {
        if (kind === 'edit') {
          if (!(await db.editTask(task.id, draft))) {
            setError(
              'This task was deleted in another tab. You can copy your draft before closing.',
            )
            return
          }
        } else {
          const deleted = await db.deleteTask(task.id)
          if (deleted) onDeleted(deleted)
        }
        close()
      },
      kind === 'edit'
        ? 'Couldn’t save the task. Your draft is still here. Try Save again.'
        : 'Couldn’t delete the task. Try Delete again.',
    )
  }

  return (
    <dialog
      ref={dialog}
      className="task-dialog"
      aria-labelledby={`${id}-heading`}
      onKeyDown={cycleDialogFocus}
      aria-describedby={kind === 'delete' ? `${id}-description` : undefined}
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) close()
      }}
    >
      <form onSubmit={submit}>
        <h2 id={`${id}-heading`}>
          {kind === 'edit' ? 'Edit task' : 'Delete task?'}
        </h2>
        {kind === 'edit' ? (
          <div className="dialog-fields">
            <label>
              Title
              <input
                ref={(element) => {
                  initialFocus.current = element
                }}
                value={draft.title}
                maxLength={MAX_TITLE_LENGTH}
                readOnly={pending}
                onChange={(event) =>
                  setDraft({ ...draft, title: event.target.value })
                }
              />
            </label>
            <DateField
              value={draft.dueDate ?? ''}
              readOnly={pending}
              onChange={(value) =>
                setDraft({ ...draft, dueDate: value || null })
              }
            />
            <div className="task-options">
              <label>
                Priority
                <select
                  value={draft.priority}
                  disabled={pending}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      priority: event.target.value as Priority,
                    })
                  }
                >
                  {priorities.map((priority) => (
                    <option key={priority} value={priority}>
                      {label(priority)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Repeat
                <select
                  value={draft.repeat ?? ''}
                  disabled={pending}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      repeat: (event.target.value || null) as Repeat | null,
                    })
                  }
                >
                  <option value="">Never</option>
                  {repeats.map((repeat) => (
                    <option key={repeat} value={repeat}>
                      {label(repeat)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {(draft.repeat || task.repeatScheduled) && (
              <p className="dialog-note">
                {task.repeatScheduled
                  ? 'This occurrence has already scheduled the next task.'
                  : 'Completing this task schedules the next occurrence.'}
              </p>
            )}
          </div>
        ) : (
          <div id={`${id}-description`} className="delete-description">
            <strong>{task.title}</strong>
            <p>Deleting a completed task keeps the growth it earned.</p>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button
            ref={
              kind === 'delete'
                ? (element) => {
                    initialFocus.current = element
                  }
                : undefined
            }
            type="button"
            className="button secondary"
            aria-disabled={pending}
            onClick={() => !pending && close()}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`button ${kind === 'edit' ? 'primary' : 'danger'}`}
            aria-disabled={pending}
          >
            {kind === 'edit' ? 'Save' : 'Delete'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function label(value: string) {
  return value[0].toUpperCase() + value.slice(1)
}
