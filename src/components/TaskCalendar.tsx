import { useLayoutEffect, useRef } from 'react'
import { formatDate, localDate, validDate, type Task } from '../tasks'
import { Icon } from './Icon'

const weekdays = Array.from(
  { length: 7 },
  (_, index) => `2024-01-0${index + 1}`,
)
const offsets: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
}

export function TaskCalendar({
  date,
  today,
  tasks,
  select,
}: {
  date: string
  today: string
  tasks: Task[]
  select: (date: string) => void
}) {
  const [year, month] = date.split('-').map(Number)
  const first = new Date(`${date.slice(0, 7)}-01T12:00:00`)
  const last = new Date(first)
  last.setMonth(month, 0)
  const offset = (first.getDay() + 6) % 7
  const dayCounts = new Map<string, number>()
  for (const task of tasks) {
    if (task.dueDate?.startsWith(date.slice(0, 7))) {
      dayCounts.set(task.dueDate, (dayCounts.get(task.dueDate) ?? 0) + 1)
    }
  }
  const selectedButton = useRef<HTMLButtonElement>(null)
  const keyboardMove = useRef(false)

  useLayoutEffect(() => {
    if (keyboardMove.current) selectedButton.current?.focus()
    keyboardMove.current = false
  }, [date])

  function moveMonth(step: number) {
    const target = new Date(first)
    target.setMonth(month - 1 + step)
    const next = localDate(target)
    if (validDate(next)) select(next)
  }

  return (
    <section className="task-calendar" aria-label="Task calendar">
      <div className="calendar-toolbar">
        <button
          type="button"
          className="icon-button"
          aria-label="Previous month"
          disabled={year === 1 && month === 1}
          onClick={() => moveMonth(-1)}
        >
          <Icon name="left" />
        </button>
        <h2 aria-live="polite">
          {formatDate(date, { month: 'long', year: 'numeric' })}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Next month"
          disabled={year === 9999 && month === 12}
          onClick={() => moveMonth(1)}
        >
          <Icon name="right" />
        </button>
        <button
          type="button"
          className="text-button calendar-today"
          onClick={() => select(today)}
        >
          Today
        </button>
      </div>
      <table
        className="calendar-grid"
        aria-label={formatDate(date, { month: 'long', year: 'numeric' })}
      >
        <thead>
          <tr>
            {weekdays.map((weekday) => (
              <th
                key={weekday}
                scope="col"
                title={formatDate(weekday, { weekday: 'long' })}
              >
                {formatDate(weekday, { weekday: 'short' })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from(
            { length: Math.ceil((offset + last.getDate()) / 7) },
            (_, week) => (
              <tr key={week}>
                {weekdays.map((weekday, index) => {
                  const day = week * 7 + index - offset + 1
                  if (day < 1 || day > last.getDate())
                    return <td key={weekday} />
                  const value = `${date.slice(0, 7)}-${String(day).padStart(2, '0')}`
                  const count = dayCounts.get(value) ?? 0
                  const selected = date === value
                  return (
                    <td key={weekday}>
                      <button
                        ref={selected ? selectedButton : undefined}
                        type="button"
                        tabIndex={selected ? 0 : -1}
                        aria-current={value === today ? 'date' : undefined}
                        aria-pressed={selected}
                        aria-label={`${formatDate(value, { dateStyle: 'full' })}, ${count} ${count === 1 ? 'task' : 'tasks'}`}
                        onClick={() => select(value)}
                        onKeyDown={(event) => {
                          const step = offsets[event.key]
                          if (!step) return
                          event.preventDefault()
                          const next = new Date(`${value}T12:00:00`)
                          next.setDate(next.getDate() + step)
                          if (validDate(localDate(next))) {
                            keyboardMove.current = true
                            select(localDate(next))
                          }
                        }}
                      >
                        <span>{day}</span>
                        <small aria-hidden="true">{count || '\u00a0'}</small>
                      </button>
                    </td>
                  )
                })}
              </tr>
            ),
          )}
        </tbody>
      </table>
      <h3 className="calendar-date">
        {formatDate(date, { dateStyle: 'full' })}
      </h3>
    </section>
  )
}
