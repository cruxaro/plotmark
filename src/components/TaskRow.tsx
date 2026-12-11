import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { formatDate, isPinned, type Task } from '../tasks'
import { Icon } from './Icon'
import type { DialogAction } from './TaskForms'

export function TaskRow({
  task,
  today,
  disabled,
  changeStatus,
  openDialog,
  changePin,
  onFocusFallback,
}: {
  task: Task
  today: string
  disabled: boolean
  changeStatus: (task: Task) => void
  openDialog: (action: DialogAction) => void
  changePin: (task: Task) => void
  onFocusFallback: () => void
}) {
  const id = useId()
  const row = useRef<HTMLLIElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menuItems = useRef<Array<HTMLButtonElement | null>>([])
  const initialItem = useRef(0)
  const [expanded, setExpanded] = useState(false)
  const completed = !!task.completion
  const menuLength = completed ? 2 : 3

  useLayoutEffect(() => {
    const element = row.current!
    return () => {
      if (element.contains(document.activeElement)) onFocusFallback()
    }
  }, [onFocusFallback])

  useLayoutEffect(() => {
    if (expanded) menuItems.current[initialItem.current]?.focus()
  }, [expanded])

  useEffect(() => {
    if (!expanded) return
    function dismissOutside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setExpanded(false)
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [expanded])

  function openMenu(index = 0) {
    initialItem.current = index
    if (expanded) menuItems.current[index]?.focus()
    else setExpanded(true)
  }

  function closeMenu() {
    setExpanded(false)
    trigger.current?.focus()
  }

  function menuKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeMenu()
      return
    }
    const current = menuItems.current.indexOf(
      document.activeElement as HTMLButtonElement,
    )
    const next = {
      ArrowDown: (current + 1) % menuLength,
      ArrowUp: (current - 1 + menuLength) % menuLength,
      Home: 0,
      End: menuLength - 1,
    }[event.key]
    if (next !== undefined) {
      event.preventDefault()
      menuItems.current[next]?.focus()
    }
  }

  function choose(kind: DialogAction['kind']) {
    closeMenu()
    if (trigger.current) openDialog({ kind, task, opener: trigger.current })
  }

  const due = task.dueDate
  const overdue = !completed && due && due < today
  const dateText =
    due === today
      ? 'Today'
      : due
        ? formatDate(due, {
            month: 'short',
            day: 'numeric',
            ...(due.slice(0, 4) !== today.slice(0, 4)
              ? { year: 'numeric' }
              : {}),
          })
        : ''

  return (
    <li
      className={`task-row${completed ? ' completed' : ''}`}
      ref={row}
      id={`task-${task.id}`}
      tabIndex={-1}
    >
      <button
        type="button"
        className="task-toggle"
        aria-label={`${completed ? 'Reopen' : 'Complete'} ${task.title}`}
        aria-disabled={disabled}
        onClick={() => !disabled && changeStatus(task)}
      >
        <span>{completed && <Icon name="check" width="14" height="14" />}</span>
      </button>
      <div className="task-content">
        <span className="task-title">{task.title}</span>
        {due && (
          <time
            className={overdue ? 'task-date overdue' : 'task-date'}
            dateTime={due}
          >
            <Icon name="calendar" width="14" height="14" />
            {overdue && 'Overdue · '}
            {dateText}
          </time>
        )}
        {((task.priority && task.priority !== 'normal') || task.repeat) && (
          <div className="task-details">
            {task.priority && task.priority !== 'normal' && (
              <span>
                {task.priority === 'high' ? 'High priority' : 'Low priority'}
              </span>
            )}
            {task.repeat && <span>Repeats {task.repeat}</span>}
          </div>
        )}
      </div>
      <div
        className="task-menu"
        ref={menu}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setExpanded(false)
        }}
      >
        <button
          type="button"
          ref={trigger}
          className="icon-button menu-trigger"
          data-task-menu
          aria-label={`Actions for ${task.title}`}
          aria-haspopup="menu"
          aria-controls={expanded ? id : undefined}
          aria-expanded={expanded}
          aria-disabled={disabled}
          onClick={() => {
            if (!disabled) {
              if (expanded) closeMenu()
              else openMenu()
            }
          }}
          onKeyDown={(event) => {
            if (
              !disabled &&
              (event.key === 'ArrowDown' || event.key === 'ArrowUp')
            ) {
              event.preventDefault()
              openMenu(event.key === 'ArrowDown' ? 0 : menuLength - 1)
            }
          }}
        >
          <Icon name="dots" />
        </button>
        {expanded && (
          <div
            className="menu-items"
            id={id}
            role="menu"
            aria-label="Task actions"
            onKeyDown={menuKeys}
          >
            <button
              ref={(element) => {
                menuItems.current[0] = element
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => choose('edit')}
            >
              <Icon name="edit" /> Edit task
            </button>
            {!completed && (
              <button
                ref={(element) => {
                  menuItems.current[1] = element
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  closeMenu()
                  changePin(task)
                }}
              >
                <Icon name="pin" />{' '}
                {isPinned(task) ? 'Unpin from Up next' : 'Pin to Up next'}
              </button>
            )}
            <button
              ref={(element) => {
                menuItems.current[menuLength - 1] = element
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => choose('delete')}
            >
              <Icon name="trash" /> Delete task
            </button>
          </div>
        )}
      </div>
    </li>
  )
}
