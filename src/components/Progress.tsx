import { useRef, useState, type KeyboardEvent } from 'react'
import { useHistory } from '../hooks'
import {
  consistency,
  dailyGrowth,
  historyDays,
  type GrowthDay,
  type Period,
} from '../progress'
import { formatDate } from '../tasks'
import { Icon } from './Icon'

const shortDate: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
const exactDate: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
}
const steps = (count: number) =>
  `${count} growth ${count === 1 ? 'step' : 'steps'}`

function GrowthChart({ points }: { points: GrowthDay[] }) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const inputs = useRef<Array<HTMLButtonElement | null>>([])
  const last = points.length - 1
  const selected = points.findIndex((point) => point.date === selectedDate)
  const active = selected < 0 ? last : selected
  const point = points[active]
  const first = points.findIndex(({ count }) => count !== null)
  const unsettled = first < 0 ? points.length : first
  const highest = Math.max(0, ...points.map(({ count }) => count ?? 0))
  const interval = Math.max(1, Math.ceil(highest / 4))
  const max = interval * 4
  const y = (count: number) => 100 - (count / max) * 100

  let line = ''
  for (let index = unsettled; index < points.length; index++) {
    const height = y(points[index].count ?? 0)
    line += index === unsettled ? `M${index},${height}` : `V${height}`
    line += `H${index + 1}`
  }

  function select(index: number, focus = false) {
    setSelectedDate(points[index].date)
    if (focus) inputs.current[index]?.focus()
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = {
      ArrowLeft: Math.max(0, index - 1),
      ArrowRight: Math.min(last, index + 1),
      Home: 0,
      End: last,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    select(target, true)
  }

  return (
    <>
      <div className="chart-layout">
        <div className="chart-y" aria-hidden="true">
          {[4, 3, 2, 1, 0].map((n) => (
            <span key={n}>{n * interval}</span>
          ))}
        </div>
        <div className="chart-area">
          <svg
            viewBox={`0 0 ${points.length} 100`}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="growth-chart"
          >
            {unsettled > 0 && (
              <rect
                width={unsettled}
                height="100"
                className="chart-unrecorded"
              />
            )}
            {[0, 25, 50, 75, 100].map((value) => (
              <path
                key={value}
                d={`M0 ${value}H${points.length}`}
                className="chart-gridline"
              />
            ))}
            {unsettled > 0 && unsettled < points.length && (
              <path d={`M${unsettled} 0V100`} className="chart-boundary" />
            )}
            {line && (
              <>
                <path
                  d={`${line}V100H${unsettled}Z`}
                  className="chart-area-fill"
                />
                <path d={line} className="chart-line" />
              </>
            )}
          </svg>
          <div
            className="chart-days"
            role="group"
            aria-label="Explore daily growth"
            style={{
              gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))`,
            }}
          >
            {points.map(({ date, count }, index) => (
              <button
                key={date}
                ref={(node) => {
                  inputs.current[index] = node
                }}
                type="button"
                aria-label={`${formatDate(date, exactDate)}, ${count === null ? 'before recording began' : steps(count)}`}
                aria-pressed={index === active}
                tabIndex={index === active ? 0 : -1}
                onFocus={() => select(index)}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') select(index)
                }}
                onClick={() => select(index)}
                onKeyDown={(event) => navigate(event, index)}
              >
                {index === active && count !== null && (
                  <span
                    className="chart-point"
                    style={{ top: y(count) + '%' }}
                  />
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="chart-x" aria-hidden="true">
          {[0, Math.round(last / 2), last].map((index) => (
            <span key={index}>{formatDate(points[index].date, shortDate)}</span>
          ))}
        </div>
      </div>
      {unsettled > 0 && (
        <p className="chart-key">
          <span aria-hidden="true" /> Before recording began
        </p>
      )}
      <div className="chart-detail">
        <div className="chart-selection">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous day"
            aria-disabled={active === 0}
            onClick={() => active > 0 && select(active - 1)}
          >
            <Icon name="left" />
          </button>
          <div aria-live="polite" aria-atomic="true">
            <time dateTime={point.date}>
              {formatDate(point.date, exactDate)}
            </time>
            <p>
              {point.count === null
                ? 'Before recording began'
                : steps(point.count)}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Next day"
            aria-disabled={active === last}
            onClick={() => active < last && select(active + 1)}
          >
            <Icon name="right" />
          </button>
        </div>
        {point.revision !== null && (
          <a
            className="button secondary"
            href={`#/garden?state=${point.revision}&date=${point.date}`}
          >
            View in Garden <Icon name="right" width="15" height="15" />
          </a>
        )}
      </div>
    </>
  )
}

export function Progress({ today }: { today: string }) {
  const [period, setPeriod] = useState<Period>(7)
  const days = historyDays(today, period)
  const { snapshot, changing, retry } = useHistory(
    days[0].start,
    days.at(-1)!.end,
  )
  const points =
    !changing && snapshot.data ? dailyGrowth(days, snapshot.data) : undefined
  const activity =
    !changing && snapshot.data ? consistency(days, snapshot.data) : undefined
  const latest = points?.at(-1)?.count ?? 0
  const hasGrowth = points?.some(({ count }) => (count ?? 0) > 0)
  const summary = hasGrowth
    ? `Your garden has ${steps(latest)}. The chart shows each day’s total.`
    : 'Complete a task to add growth.'

  return (
    <>
      <header className="workspace-heading">
        <h1 id="progress" tabIndex={-1}>
          Progress
        </h1>
        <div className="chart-period" role="group" aria-label="Date range">
          {([7, 30] as const).map((length) => (
            <button
              type="button"
              key={length}
              aria-pressed={length === period}
              onClick={() => setPeriod(length)}
            >
              {length} days
            </button>
          ))}
        </div>
      </header>
      <section className="chart-panel" aria-labelledby="growth-heading">
        <header className="chart-heading">
          <div>
            <h2 id="growth-heading">Garden growth</h2>
            <p>{points ? summary : 'Daily garden totals'}</p>
            {activity && (
              <p className="consistency">
                <span>
                  {activity.activeDays} of {period} days with completions
                </span>
                <span>
                  Longest streak: {activity.best}{' '}
                  {activity.best === 1 ? 'day' : 'days'}
                </span>
              </p>
            )}
          </div>
        </header>
        {snapshot.status === 'error' ? (
          <div className="workspace-error">
            <p role="alert">Couldn’t open garden history.</p>
            <button type="button" className="button secondary" onClick={retry}>
              Try again
            </button>
          </div>
        ) : points ? (
          <GrowthChart key={period} points={points} />
        ) : (
          <p className="opening" role="status">
            Loading garden history…
          </p>
        )}
      </section>
    </>
  )
}
