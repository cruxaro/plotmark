import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  bedCount,
  bedGrowth,
  GROWTH_PER_BED,
  planting,
  PLANTS_PER_BED,
  stages,
  type Stage,
  type WateringRange,
} from '../garden'
import {
  forestArrival,
  forestCount,
  groveWildlife,
  groveCount,
  groveTreeCount,
  groveTrees,
  sitePoint,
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
import { BedArt, Plant } from './BedArt'
import {
  groveRegion,
  regionGrove,
  unlockedRegions,
  type Destination,
} from '../regions'
import type { ForestView } from './garden-renderer'
import { Icon } from './Icon'
import { overviewExtent } from '../landscape'
import { WorldSound } from './WorldSound'
import {
  discoveriesIn,
  siteById,
  type SiteId,
  type WorldScale,
  isOrbital,
} from '../world-progress'

const historyDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
})

type Place =
  | { kind: 'beds' }
  | { kind: 'clearing' }
  | { kind: 'overview' }
  | { kind: 'region'; id: Destination }
  | { kind: 'site'; id: SiteId }
  | { kind: 'grove'; index: number; resident?: Resident; point?: Point }

export type GardenReading = {
  count: number
  revision: number | null
  date: string | null
}

export function Garden({
  initialRevision,
  initialDate,
  initialDestination,
  suspended,
  onReading,
}: {
  initialRevision: number | null
  initialDate: string | null
  initialDestination: Destination | null
  suspended: boolean
  onReading: (reading: GardenReading) => void
}) {
  const [revision, setRevision] = useState(initialRevision)
  const [asOfDate, setAsOfDate] = useState(initialDate)
  const [selectedBed, selectBed] = useState<number | null>(null)
  const [place, setPlace] = useState<Place | null>(
    initialDestination === 'clearing'
      ? { kind: 'clearing' }
      : initialDestination === 'overview'
        ? { kind: 'overview' }
        : initialDestination === 'bed'
          ? { kind: 'beds' }
          : initialDestination
            ? initialDestination.startsWith('site:')
              ? { kind: 'site', id: initialDestination.slice(5) as SiteId }
              : { kind: 'region', id: initialDestination }
            : null,
  )
  const [paused, setPaused] = useState(() => forestPreference('paused'))
  const [reveal, setReveal] = useState<WateringRange | null>(null)
  const [waterMessage, setWaterMessage] = useState('')
  const [cameraVisit, setCameraVisit] = useState(0)
  const [scale, setScale] = useState<WorldScale>('Garden')
  const [arrival, setArrival] = useState<{
    grove: number
    message: string
    points: Point[]
    ids: SiteId[]
  } | null>(null)
  const historyLabel = useRef<HTMLParagraphElement>(null)
  const sceneLabel = useRef<HTMLParagraphElement>(null)
  const { snapshot, retry } = useGarden(revision)
  const { pending, error, write } = useWrite()
  const data = snapshot.data
  const record = data?.record
  const count = record?.count ?? data?.count
  const growthCount = count ?? 0
  const groves = groveCount(growthCount)
  const regions = unlockedRegions(growthCount)
  const regionDestination =
    place?.kind === 'region'
      ? regions.find((region) => region.id === place.id)
      : undefined
  const isOverview = place?.kind === 'overview'
  const isClearing = place?.kind === 'clearing'
  const readingTerritory = isOverview || scale === 'Regions' || isOrbital(scale)
  const defaultGrove = revision === null ? 0 : groves - 1
  const resolvedSite = place?.kind === 'site' ? siteById(place.id) : null
  const site =
    resolvedSite && growthCount >= resolvedSite.at ? resolvedSite : null
  const activePlace =
    place?.kind === 'grove' && place.index < groves ? place : null
  const grove = isClearing
    ? 0
    : (site?.grove ??
      activePlace?.index ??
      (regionDestination
        ? regionGrove(regionDestination)
        : Math.max(0, defaultGrove)))
  const wildlife = groveWildlife(growthCount, grove)
  const biome = groveRegion(grove, growthCount)
  const resident = activePlace?.resident
  const destination = activePlace?.point
  const present =
    resident &&
    (wildlife.some((animal) => animal === resident) ||
      groveTrees(growthCount, grove).some(
        (tree) => tree.x === destination?.x && tree.z === destination?.z,
      ))
  const point = site
    ? sitePoint(site.id, grove)
    : present
      ? (destination ?? null)
      : null
  const localArrival =
    arrival?.grove === grove &&
    revision === null &&
    data?.revision === null &&
    arrival.ids.every((id) => (siteById(id)?.at ?? Infinity) <= growthCount)
      ? arrival
      : null
  const showForest = groves > 0 && place?.kind !== 'beds'
  const forest: ForestView | null = showForest
    ? {
        grove,
        count: growthCount,
        close: isClearing,
        focus: point,
        overview: isOverview,
        visit: cameraVisit,
      }
    : null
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
  const bed = Math.min(
    selectedBed ?? (initialDestination === 'bed' ? 0 : beds - 1),
    beds - 1,
  )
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

  const recordedId = record?.id ?? null
  useEffect(() => {
    if (count !== undefined && !switching)
      onReading({ count, revision: recordedId, date: asOfDate })
  }, [asOfDate, count, onReading, recordedId, switching])

  useEffect(() => {
    if (!reveal) return
    const timer = window.setTimeout(() => setReveal(null), 1200)
    return () => window.clearTimeout(timer)
  }, [reveal])

  useEffect(() => {
    if (
      snapshot.status !== 'ready' ||
      switching ||
      revision !== null ||
      !showForest ||
      isOverview ||
      isOrbital(scale) ||
      scale === 'Regions'
    )
      return
    const candidates = discoveriesIn(growthCount, grove)
    if (!candidates.length) return
    let here = true
    void db
      .claimArrivals(candidates)
      .then((ids) => {
        if (!here || !ids.length) return
        const items = candidates.filter((site) => ids.includes(site.id))
        const message =
          items.length === 1
            ? `${items[0].name} arrived.`
            : `${items[0].name} and ${items.length - 1} more discoveries here.`
        setArrival({
          grove,
          message,
          points: items.map((site) => sitePoint(site.id, grove)),
          ids: items.map((site) => site.id),
        })
      })
      .catch(() => undefined)
    return () => {
      here = false
    }
  }, [
    grove,
    growthCount,
    isOverview,
    revision,
    scale,
    showForest,
    snapshot.status,
    switching,
  ])

  function viewBed(bed: number | null) {
    setReveal(null)
    selectBed(bed)
  }

  function visit(view: Place | null, focus = false) {
    setPlace(view)
    setCameraVisit((visit) => visit + 1)
    setArrival(null)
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
    setArrival(null)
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

  const regionControls = forest ? (
    <div className="forest-places" role="group" aria-label="Explore the forest">
      <select
        aria-label="Forest region"
        value={
          site
            ? `site:${site.id}`
            : isOverview || scale === 'Regions' || isOrbital(scale)
              ? 'overview'
              : biome.id
        }
        onChange={(event) =>
          visit(
            event.target.value === 'overview'
              ? { kind: 'overview' }
              : event.target.value.startsWith('site:')
                ? { kind: 'site', id: event.target.value.slice(5) as SiteId }
                : { kind: 'region', id: event.target.value as Destination },
          )
        }
      >
        <option value="overview">Forest overview</option>
        {regions.map((region) => (
          <option key={region.id} value={region.id}>
            {region.id === 'trailhead' ? 'Trailhead valley' : region.name}
          </option>
        ))}
        {site && <option value={`site:${site.id}`}>{site.name}</option>}
      </select>
      <button
        className="button secondary"
        type="button"
        aria-pressed={isClearing}
        onClick={() =>
          visit(isClearing ? { kind: 'grove', index: 0 } : { kind: 'clearing' })
        }
      >
        Trailhead
      </button>
      <ForestGuide
        count={growthCount}
        grove={grove}
        onSite={(id) => visit({ kind: 'site', id }, true)}
        onVisit={(index, resident, point) =>
          visit({ kind: 'grove', index, resident, point }, true)
        }
      />
      {(isClearing || point) && (
        <button
          className="text-button"
          type="button"
          onClick={() => visit({ kind: 'grove', index: grove }, true)}
        >
          Overview
        </button>
      )}
      <button
        className="text-button"
        aria-label="Browse beds"
        type="button"
        onClick={() => visit({ kind: 'beds' }, true)}
      >
        Beds
      </button>
    </div>
  ) : groves > 0 ? (
    <button
      className="text-button bed-return"
      type="button"
      onClick={() => visit(null, true)}
    >
      Back to forest
    </button>
  ) : null

  return (
    <section
      className="garden"
      aria-labelledby="garden"
      data-territory-radius={Math.floor(overviewExtent(growthCount))}
    >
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
              toolbar={regionControls}
              soundControl={
                <WorldSound
                  habitat={
                    grove >= 103 && grove <= 134
                      ? 'coast'
                      : grove >= 207 && grove <= 244
                        ? 'grassland'
                        : grove >= 19 && grove < 30
                          ? 'woods'
                          : 'river'
                  }
                  scale={scale}
                  suspended={suspended}
                />
              }
              onScale={setScale}
              onRegion={(id) => visit({ kind: 'region', id })}
              onGrove={(index) => visit({ kind: 'grove', index })}
              onReset={() => {
                if (
                  forest &&
                  (grove !== 0 || isOverview || isClearing || point)
                )
                  visit({ kind: 'grove', index: 0 })
              }}
              arrivals={localArrival?.points}
              suspended={suspended}
              description={
                forest
                  ? readingTerritory
                    ? `${forestCount(growthCount).toLocaleString()} trees across ${regions.length} ${regions.length === 1 ? 'region' : 'regions'}.`
                    : `Grove ${grove + 1}. ${treesLabel}. ${residentNote}.`
                  : bedDescription
              }
              forest={forest}
              introduce={
                !switching &&
                revision === null &&
                !record &&
                !place &&
                !isOverview &&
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
            <details className="world-details" open>
              <summary>{record ? 'Recorded garden' : 'Garden details'}</summary>
              <div className="world-detail-content">
                {localArrival && (
                  <p className="world-arrival" role="status">
                    {localArrival.message}
                  </p>
                )}
                <div className="garden-tools">
                  {forest ? (
                    <div className="forest-explore">
                      <div className="forest-caption">
                        <p
                          className="forest-place"
                          ref={sceneLabel}
                          tabIndex={-1}
                        >
                          {site?.name ??
                            (point ? resident : null) ??
                            (isClearing
                              ? 'Trailhead clearing'
                              : readingTerritory
                                ? 'Forest overview'
                                : groves === 1 && treeCount === 0
                                  ? 'River valley'
                                  : `Grove ${grove + 1}`)}
                        </p>
                        <p>
                          {readingTerritory ? (
                            `${forestCount(growthCount).toLocaleString()} trees · ${regions.length} ${regions.length === 1 ? 'region' : 'regions'}`
                          ) : (
                            <>
                              {treesLabel} · {residentNote}
                              {site && ` · ${site.description}`}
                              {biome.at > GROWTH_PER_BED && ' · ' + biome.name}
                            </>
                          )}
                        </p>
                      </div>
                      {!isOverview && groves > 1 && (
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
                      {groves > 3 && !isOverview && (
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
                          <strong>
                            Bed {String(bed + 1).padStart(2, '0')}
                          </strong>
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
                  !isOverview && (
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
                  )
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
                            <Plant
                              stage={(index + 1) as Stage}
                              variety="Basil"
                            />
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
                          data.previous !== undefined &&
                          viewHistory(data.previous)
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
              </div>
            </details>
          </>
        )}
      </div>
    </section>
  )
}
