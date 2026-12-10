import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import type { Task } from '../tasks'
import { Icon } from './Icon'

function searchable(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase()
}

export function TaskSearch({
  tasks,
  onChoose,
  onDismiss,
}: {
  tasks: Task[]
  onChoose: (task: Task) => void
  onDismiss: () => void
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [selected, select] = useState(0)
  const id = useId()
  const keyword = searchable(query.trim())
  const matches = keyword
    ? tasks.filter((task) => searchable(task.title).includes(keyword))
    : []
  const index = Math.min(selected, matches.length - 1)
  const optionId = (index: number) => `${id}-option-${index}`

  useLayoutEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    input.current?.focus()
    return () => dialog.close()
  }, [])

  function dismiss() {
    modal.current?.close()
    onDismiss()
  }

  function choose(task: Task) {
    modal.current?.close()
    onChoose(task)
  }

  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      dismiss()
      return
    }
    if (matches.length === 0) return
    if (event.key === 'Enter') {
      event.preventDefault()
      choose(matches[index])
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : -1
    const next = (index + step + matches.length) % matches.length
    select(next)
    document
      .getElementById(optionId(next))
      ?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <dialog
      ref={modal}
      className="task-dialog search-dialog"
      aria-labelledby={id + '-title'}
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
    >
      <header>
        <h2 id={id + '-title'}>Find a task</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Close search"
          onClick={dismiss}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="search-field">
        <Icon name="search" />
        <input
          ref={input}
          role="combobox"
          type="search"
          aria-label="Search task titles"
          aria-autocomplete="list"
          aria-controls={id + '-results'}
          aria-expanded={matches.length > 0}
          aria-activedescendant={index >= 0 ? optionId(index) : undefined}
          placeholder="Search titles…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            select(0)
          }}
          onKeyDown={navigate}
        />
      </div>
      {matches.length === 0 && (
        <p className="search-message" role="status">
          {keyword ? 'No matching tasks.' : 'Search open and completed tasks.'}
        </p>
      )}
      <ul
        id={id + '-results'}
        className="search-results"
        role="listbox"
        aria-label="Matching tasks"
        hidden={!matches.length}
      >
        {matches.map((task, position) => (
          <li
            key={task.id}
            id={optionId(position)}
            role="option"
            aria-selected={position === index}
            onClick={() => choose(task)}
          >
            <span>{task.title}</span>
            <small>{task.completion ? 'Completed' : 'Open'}</small>
          </li>
        ))}
      </ul>
    </dialog>
  )
}
