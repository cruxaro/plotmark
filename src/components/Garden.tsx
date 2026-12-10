import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  bedCount,
  bedGrowth,
  GROWTH_PER_BED,
  planting,
  PLANTS_PER_BED,
  stages,
  type Stage,
  type Variety,
  type WateringRange,
} from '../garden'
import {
  forestArrival,
  forestWildlife,
  groveCount,
  groveTreeCount,
  groveTrees,
  TREES_PER_GROVE,
  type Point,
  type Resident,
} from '../forest'
import { forestPreference, saveForestPreference } from '../forest-preferences'
import { useGarden, useWrite } from '../hooks'
import { db } from '../storage'
import { formatDate } from '../tasks'
import { GardenScene } from './GardenScene'
import { ForestGuide } from './ForestGuide'
import { ForestStill } from './ForestStill'
import type { ForestView } from './garden-renderer'
import { Icon } from './Icon'

const palettes: Record<Variety, [string, string]> = {
  Basil: ['#3F6D49', '#79935D'],
  Calendula: ['#597B4E', '#D29B3D'],
  Oats: ['#607A45', '#B48B44'],
  Nasturtium: ['#4A744F', '#BE694C'],
  Fern: ['#3F6D49', '#728F58'],
  Chamomile: ['#587347', '#FCF0D0'],
}

function Plant({ stage, variety }: { stage: Stage; variety: Variety }) {
  if (stage === 0) return null
  const [green, accent] = palettes[variety]
  const bloom =
    stage === 3 &&
    (variety === 'Calendula' ||
      variety === 'Nasturtium' ||
      variety === 'Chamomile')

  return (
    <g>
      <path
        d="M0 0Q-1-9 1-14"
        stroke={green}
        strokeWidth="1.7"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M0-7Q-10-5-12-15Q-3-16 0-7M0-10Q1-20 10-19Q11-12 0-10"
        fill={green}
      />
      {stage >= 2 && (
        <>
          <path
            d="M0-1Q4-19 0-29M0-11L-13-21m14 4 11-7"
            stroke={green}
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M-4-15Q-16-13-20-24Q-8-27-4-15M2-18Q7-29 18-28Q17-19 2-18M1-23Q-7-26-5-34Q4-33 1-23"
            fill={green}
          />
        </>
      )}
      {stage === 3 && (
        <>
          <path
            d="M0-5Q-1-23-12-37M2-13Q10-25 13-37M0-26L1-43"
            stroke={green}
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M-6-27Q-18-24-22-34Q-12-37-6-27M7-26Q12-38 22-36Q21-27 7-26"
            fill={green}
          />
          {bloom ? (
            <g fill={accent}>
              <path d="M-12-42a3 3 0 0 1 3 2 3 3 0 1 1 2 6 3 3 0 0 1-5 3 3 3 0 0 1-5-3 3 3 0 1 1 2-6 3 3 0 0 1 3-2Z" />
              <path d="M1-50a4 4 0 0 1 4 3 4 4 0 1 1 3 7 4 4 0 0 1-7 3 4 4 0 0 1-6-3 4 4 0 1 1 2-7 4 4 0 0 1 4-3Z" />
              <circle cx="14" cy="-39" r="5.5" />
              <path
                d="M-12-37h.01M1-44h.01m13 5h.01"
                stroke={variety === 'Chamomile' ? '#9A6D2C' : '#74432B'}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </g>
          ) : variety === 'Oats' ? (
            <path
              d="M1-37Q-5-43 1-50Q7-43 1-37m-11 2q-9-1-9-10 8 1 9 10m22 1q-1-8 7-11 2 8-7 11"
              fill={accent}
            />
          ) : variety === 'Fern' ? (
            <path
              d="M-11-34q-8 0-10-6 7 0 10 6m0-4q-2-6 4-9 0 6-4 9m10 1q-8-3-9-9 7 0 9 9m1-5q0-6 7-9-1 7-7 9m12 7q2-7 9-8-2 7-9 8m1-4q-5-3-4-10 6 4 4 10"
              fill={accent}
            />
          ) : (
            <path
              d="M1-36Q-8-42 1-51Q10-43 1-36M-8-32Q-19-32-21-43Q-11-43-8-32M10-32Q11-43 21-45Q22-35 10-32"
              fill={accent}
            />
          )}
        </>
      )}
    </g>
  )
}

const furrows = [
  [173, 91],
  [224, 116],
  [276, 141],
  [118, 116],
  [169, 141],
  [221, 166],
]

function BedArt({ bed, growth }: { bed: number; growth: number }) {
  const plants = furrows.map(([x, y], slot) => ({
    x,
    y,
    ...planting(bed, slot, growth),
  }))
  const depthOrder = [...plants].sort((first, second) => first.y - second.y)
  return (
    <svg className="bed-art" viewBox="0 0 404 254" aria-hidden="true">
      <path d="m48 130 124-67 174 77-126 73Z" fill="#172018" />
      <g
        fill="none"
        stroke="#839074"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m57 93-2-6m2 6 3-9m-3 9 5-3M106 187l-6-5m6 5-1-9m1 9 3-5m197 12-3-5m3 5 1-9m-1 9 5-4m26-87-3-6m3 6 2-10m-2 10 4-6m-104-60 1-6m-1 6-3-4" />
      </g>
      <g fill="#7A7D65">
        <path d="m68 167 5-5 8 2 2 4-7 4ZM318 173l6-4 6 4-3 4-7-1ZM263 66l6-4 6 3-1 3-8 1ZM139 53l5-3 7 2 1 3-7 2Z" />
        <path d="m63 174 5-3 4 4-6 2Zm267 4 5-2 2 3-5 2Zm-47-108 5-2 3 3-6 2Z" />
      </g>
      <path
        d="m64 124 157 74 109-56v-16l-156-73L64 108Z"
        fill="#BD946D"
        stroke="#89664C"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M64 108 174 53l156 73-109 57Z"
        fill="#E1BD91"
        stroke="#89664C"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="m77 109 97-47 143 65-97 49Z"
        fill="#BE936C"
        stroke="#A07755"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="m221 183 109-57v16l-109 56Z"
        fill="#A67855"
        stroke="#89664C"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="m71 118 64 30m10 5 67 32m20-1 47-24m11-6 30-15"
        fill="none"
        stroke="#89664C"
        strokeOpacity=".48"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <g
        fill="none"
        stroke="#9D7554"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeDasharray="3 5"
      >
        <path d="m123 89 145 67m-100-92-85 42m51 28 91-46m-39 70 91-46" />
      </g>
      {depthOrder.map(({ x, y, stage, variety }) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y - 4})`}>
          <path
            d="M-12 1q5-5 10-3m3 7q6 1 12-4m-12-2 3-1"
            fill="none"
            stroke="#896347"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <Plant stage={stage} variety={variety} />
        </g>
      ))}
    </svg>
  )
}

const historyDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
})

type Place =
  | { kind: 'beds' }
  | { kind: 'clearing' }
  | { kind: 'grove'; index: number; resident?: Resident; point?: Point }

export function Garden({
  initialRevision,
  initialDate,
}: {
  initialRevision: number | null
  initialDate: string | null
}) {
  const [revision, setRevision] = useState(initialRevision)
  const [asOfDate, setAsOfDate] = useState(initialDate)
  const [selectedBed, selectBed] = useState<number | null>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [firstValley] = useState(
    () => initialRevision === null && !forestPreference('visited'),
  )
  const [paused, setPaused] = useState(() => forestPreference('paused'))
  const [reveal, setReveal] = useState<WateringRange | null>(null)
  const [waterMessage, setWaterMessage] = useState('')
  const historyLabel = useRef<HTMLParagraphElement>(null)
  const sceneLabel = useRef<HTMLParagraphElement>(null)
  const { snapshot, retry } = useGarden(revision)
  const { pending, error, write } = useWrite()
  const data = snapshot.data
  const record = data?.record
  const count = record?.count ?? data?.count
  const growthCount = count ?? 0
  const groves = groveCount(growthCount)
  const isClearing = place?.kind === 'clearing'
  const defaultGrove = firstValley && revision === null ? 0 : groves - 1
  const activePlace =
    place?.kind === 'grove' && place.index < groves ? place : null
  const grove = isClearing
    ? 0
    : (activePlace?.index ?? Math.max(0, defaultGrove))
  const wildlife = grove === 0 ? forestWildlife(growthCount) : []
  const resident = activePlace?.resident
  const destination = activePlace?.point
  const present =
    resident &&
    (wildlife.some((animal) => animal === resident) ||
      groveTrees(growthCount, grove).some(
        (tree) => tree.x === destination?.x && tree.z === destination?.z,
      ))
  const point = present ? (destination ?? null) : null
  const showForest = groves > 0 && place?.kind !== 'beds'
  const forest = useMemo<ForestView | null>(
    () =>
      showForest
        ? { grove, count: growthCount, close: isClearing, focus: point }
        : null,
    [showForest, grove, growthCount, isClearing, point],
  )
  const treeCount = groveTreeCount(growthCount, grove)
  const treesLabel = `${treeCount} ${treeCount === 1 ? 'tree' : 'trees'}`
  const residentNote = wildlife.length
    ? wildlife.join(', ')
    : 'No wildlife in this grove'
  const recent = data ? Math.max(0, data.count - data.wateredCount) : 0
  const switching = data?.revision !== revision
  const canWater =
    snapshot.status === 'ready' &&
    !record &&
    !switching &&
    recent > 0 &&
    !pending
  const beds = bedCount(growthCount)
  const bed = Math.min(selectedBed ?? beds - 1, beds - 1)
  const growth = bedGrowth(growthCount, bed)
  const plants = Array.from({ length: PLANTS_PER_BED }, (_, slot) =>
    planting(bed, slot, growth),
  )
  const bedDescription =
    plants
      .flatMap(({ stage, variety }) =>
        stage ? [variety + ', ' + stages[stage - 1].toLowerCase()] : [],
      )
      .join('; ') || 'Bare soil with six planting spots'

  useEffect(() => {
    if (!reveal) return
    const timer = window.setTimeout(() => setReveal(null), 1200)
    return () => window.clearTimeout(timer)
  }, [reveal])

  function viewBed(bed: number | null) {
    setReveal(null)
    selectBed(bed)
  }

  function visit(view: Place | null, focus = false) {
    setPlace(view)
    setReveal(null)
    if (focus) {
      requestAnimationFrame(() => sceneLabel.current?.focus())
    }
  }

  function jumpToGrove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = Number(new FormData(event.currentTarget).get('grove'))
    if (Number.isInteger(value) && value >= 1 && value <= groves)
      visit({ kind: 'grove', index: value - 1 })
  }

  function toggleMotion() {
    saveForestPreference('paused', !paused)
    setPaused(!paused)
  }

  function viewHistory(id?: number) {
    if (switching || snapshot.status !== 'ready') return
    setRevision(id ?? null)
    setAsOfDate(null)
    setPlace(null)
    selectBed(null)
    setReveal(null)
    setWaterMessage('')
  }

  function water() {
    if (!canWater) return
    void write(async () => {
      const range = await db.waterNewGrowth()
      if (!range) return
      setReveal(range)
      if (forest) {
        setPlace({ kind: 'grove', index: groveCount(range.to) - 1 })
        setWaterMessage(forestArrival(range.from, range.to))
        return
      }
      selectBed(null)
      const steps = range.to - range.from
      const affectedBeds =
        bedCount(range.to) - Math.floor(range.from / GROWTH_PER_BED)
      setWaterMessage(
        `Watered ${steps} ${steps === 1 ? 'growth step' : 'growth steps'}${affectedBeds > 1 ? ` across ${affectedBeds} beds` : ''}.`,
      )
    }, 'Couldn’t water the garden. Try again.')
  }

  return (
    <section className="garden" aria-labelledby="garden">
      <div className="garden-body">
        {!data || snapshot.status === 'error' ? (
          <div className="bed-stage garden-unavailable">
            {snapshot.status === 'opening' ? (
              <p role="status">Opening garden…</p>
            ) : (
              <div>
                <p role="alert">
                  Couldn’t open the garden. Check whether this browser allows
                  site storage.
                </p>
                <button
                  className="button secondary"
                  type="button"
                  onClick={retry}
                >
                  Try again
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <GardenScene
              bed={bed}
              growth={growth}
              description={
                forest
                  ? `Grove ${grove + 1}. ${treesLabel}. ${residentNote}.`
                  : bedDescription
              }
              forest={forest}
              introduce={
                !switching &&
                revision === null &&
                !record &&
                !place &&
                grove === 0
              }
              paused={paused}
              toggleMotion={toggleMotion}
              reveal={
                !record &&
                reveal?.to === data.count &&
                (forest || bed === beds - 1)
                  ? reveal
                  : null
              }
            >
              {forest ? (
                <ForestStill view={forest} />
              ) : (
                <BedArt bed={bed} growth={growth} />
              )}
            </GardenScene>
            <div className="garden-tools">
              {forest ? (
                <div className="forest-explore">
                  <div className="forest-caption">
                    <p className="forest-place" ref={sceneLabel} tabIndex={-1}>
                      {(point ? resident : null) ??
                        (isClearing
                          ? 'Trailhead clearing'
                          : groves === 1 && treeCount === 0
                            ? 'River valley'
                            : `Grove ${grove + 1}`)}
                    </p>
                    <p>
                      {treesLabel} · {residentNote}
                    </p>
                  </div>
                  <div
                    className="forest-places"
                    aria-label="Explore the forest"
                    role="group"
                  >
                    <button
                      className="button secondary"
                      type="button"
                      aria-pressed={isClearing}
                      onClick={() =>
                        visit(
                          isClearing
                            ? { kind: 'grove', index: 0 }
                            : { kind: 'clearing' },
                        )
                      }
                    >
                      Trailhead
                    </button>
                    {(isClearing || point) && (
                      <button
                        className="text-button"
                        type="button"
                        onClick={() =>
                          visit({ kind: 'grove', index: grove }, true)
                        }
                      >
                        Overview
                      </button>
                    )}
                    {groves > 1 && (
                      <div
                        className="bed-navigation"
                        role="group"
                        aria-label="Browse groves"
                      >
                        <button
                          className="icon-button"
                          type="button"
                          aria-label="Previous grove"
                          aria-disabled={grove === 0}
                          onClick={() =>
                            grove > 0 &&
                            visit({ kind: 'grove', index: grove - 1 })
                          }
                        >
                          <Icon name="left" />
                        </button>
                        <span aria-live="polite">
                          {grove + 1} / {groves}
                        </span>
                        <button
                          className="icon-button"
                          type="button"
                          aria-label="Next grove"
                          aria-disabled={grove === groves - 1}
                          onClick={() =>
                            grove < groves - 1 &&
                            visit({ kind: 'grove', index: grove + 1 })
                          }
                        >
                          <Icon name="right" />
                        </button>
                      </div>
                    )}
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => visit({ kind: 'beds' }, true)}
                    >
                      Browse beds
                    </button>
                  </div>
                  {groves > 3 && (
                    <details className="grove-jump">
                      <summary>Jump to a grove</summary>
                      <form onSubmit={jumpToGrove}>
                        <label htmlFor="grove-number">Grove number</label>
                        <input
                          id="grove-number"
                          name="grove"
                          type="number"
                          min="1"
                          max={groves}
                          placeholder={String(grove + 1)}
                          required
                        />
                        <button className="button secondary" type="submit">
                          Go
                        </button>
                      </form>
                    </details>
                  )}
                </div>
              ) : (
                <div className="bed-details">
                  <div className="bed-name">
                    <p className="bed-title" ref={sceneLabel} tabIndex={-1}>
                      <strong>Bed {String(bed + 1).padStart(2, '0')}</strong>
                    </p>
                    <span>
                      {growth} / {GROWTH_PER_BED} growth
                    </span>
                  </div>
                  <div
                    className="bed-navigation"
                    aria-label="Browse garden beds"
                    role="group"
                  >
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Previous bed"
                      aria-disabled={bed === 0}
                      onClick={() => bed > 0 && viewBed(bed - 1)}
                    >
                      <Icon name="left" />
                    </button>
                    <span>
                      {bed + 1} / {beds}
                    </span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Next bed"
                      aria-disabled={bed === beds - 1}
                      onClick={() =>
                        bed < beds - 1 &&
                        viewBed(bed + 1 === beds - 1 ? null : bed + 1)
                      }
                    >
                      <Icon name="right" />
                    </button>
                  </div>
                  {groves > 0 && (
                    <button
                      className="text-button bed-return"
                      type="button"
                      onClick={() => visit(null, true)}
                    >
                      Back to forest
                    </button>
                  )}
                </div>
              )}
              {!record && (
                <div className="garden-watering">
                  <button
                    className="button secondary"
                    type="button"
                    aria-disabled={!canWater}
                    onClick={water}
                  >
                    Water new growth
                  </button>
                  <div aria-live="polite" aria-atomic="true">
                    {recent > 0 ? (
                      <p>
                        {forest
                          ? forestArrival(data.wateredCount, data.count)
                          : `${recent} new ${recent === 1 ? 'growth step' : 'growth steps'}`}
                      </p>
                    ) : (
                      <p>{waterMessage || 'No new growth'}</p>
                    )}
                  </div>
                </div>
              )}
              {error && !record && (
                <p className="form-error watering-error" role="alert">
                  {error}
                </p>
              )}
            </div>
            {forest ? (
              <div
                className="grove-meter"
                role="meter"
                aria-label="Trees in this grove"
                aria-valuenow={treeCount}
                aria-valuemin={0}
                aria-valuemax={TREES_PER_GROVE}
                aria-valuetext={treesLabel}
              >
                {Array.from({ length: TREES_PER_GROVE }, (_, index) => (
                  <span key={index} data-earned={index < treeCount} />
                ))}
              </div>
            ) : (
              <>
                <div
                  className="growth-meter"
                  role="meter"
                  aria-label="Growth in this bed"
                  aria-valuenow={growth}
                  aria-valuemin={0}
                  aria-valuemax={GROWTH_PER_BED}
                >
                  {plants.map(({ stage, variety }) => (
                    <span key={variety} data-stage={stage} />
                  ))}
                </div>
                <div
                  className="garden-legend"
                  aria-label="Plant stages"
                  role="group"
                >
                  {stages.map((stage, index) => (
                    <span key={stage}>
                      <svg
                        width="22"
                        height="23"
                        viewBox="-26 -54 52 57"
                        aria-hidden="true"
                      >
                        <Plant stage={(index + 1) as Stage} variety="Basil" />
                      </svg>
                      {stage}
                    </span>
                  ))}
                </div>
              </>
            )}
            <div className="garden-meta">
              <div
                className="garden-history"
                role="group"
                aria-label="Garden history"
              >
                <p
                  ref={historyLabel}
                  tabIndex={-1}
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <span className="history-label" aria-hidden="true">
                    History
                  </span>
                  <strong>
                    {record
                      ? record.starting
                        ? 'Starting state'
                        : 'Recorded state'
                      : 'Live plot'}
                  </strong>
                  {record && asOfDate && (
                    <time dateTime={asOfDate}>
                      {formatDate(asOfDate, {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </time>
                  )}
                  {record && !asOfDate && (
                    <time dateTime={new Date(record.at).toISOString()}>
                      {historyDate.format(record.at)}
                    </time>
                  )}
                </p>
                <div className="history-actions">
                  {record && (
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => {
                        if (initialRevision !== null) {
                          window.location.hash = '#/garden'
                          return
                        }
                        historyLabel.current?.focus({ preventScroll: true })
                        viewHistory()
                      }}
                    >
                      Return to live
                    </button>
                  )}
                  <button
                    className="icon-button"
                    type="button"
                    aria-label="Previous state"
                    aria-disabled={switching || data.previous === undefined}
                    onClick={() =>
                      data.previous !== undefined && viewHistory(data.previous)
                    }
                  >
                    <Icon name="left" />
                  </button>
                  <button
                    className="icon-button"
                    type="button"
                    aria-label="Next state"
                    aria-disabled={switching || data.next === undefined}
                    onClick={() =>
                      data.next !== undefined && viewHistory(data.next)
                    }
                  >
                    <Icon name="right" />
                  </button>
                </div>
              </div>
              <p className="garden-total">
                <strong>{count}</strong>{' '}
                {count === 1 ? 'contribution' : 'contributions'}
              </p>
            </div>
            {forest && (
              <ForestGuide
                count={growthCount}
                grove={grove}
                onVisit={(index, resident, point) =>
                  visit({ kind: 'grove', index, resident, point }, true)
                }
              />
            )}
          </>
        )}
      </div>
    </section>
  )
}
