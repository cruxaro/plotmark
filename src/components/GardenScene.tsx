import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { bedGrowth, type WateringRange } from '../garden'
import { forestPreference, saveForestPreference } from '../forest-preferences'
import type { Point } from '../forest'
import type { RegionId } from '../regions'
import type { WorldScale } from '../world-progress'
import type {
  CameraAction,
  ForestView,
  mountGardenScene,
} from './garden-renderer'

const actions: [CameraAction, string, string][] = [
  ['left', 'Rotate left', '↶'],
  ['right', 'Rotate right', '↷'],
  ['closer', 'Zoom in', '+'],
  ['farther', 'Zoom out', '−'],
  ['reset', 'Reset view', 'Reset'],
]

type Scene = NonNullable<ReturnType<typeof mountGardenScene>>

export function GardenScene({
  bed,
  growth,
  description,
  reveal,
  forest,
  introduce,
  paused,
  toggleMotion,
  toolbar,
  soundControl,
  preview = false,
  suspended = false,
  onScale,
  onRegion,
  onGrove,
  onReset,
  arrivals,
  children,
}: {
  bed: number
  growth: number
  description: string
  reveal: WateringRange | null
  forest: ForestView | null
  introduce: boolean
  paused: boolean
  toggleMotion?: () => void
  toolbar?: ReactNode
  soundControl?: ReactNode
  preview?: boolean
  suspended?: boolean
  onScale?: (scale: WorldScale) => void
  onRegion?: (region: RegionId) => void
  onGrove?: (grove: number) => void
  onReset?: () => void
  arrivals?: Point[]
  children: ReactNode
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const introduced = useRef(false)
  const played = useRef<WateringRange | null>(null)
  const arrived = useRef<Point[] | null>(null)
  const descriptionId = useId()
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>(
    'loading',
  )
  const [scale, setScale] = useState<WorldScale>('Garden')
  const updateScale = useEffectEvent((value: WorldScale) => {
    setScale(value)
    onScale?.(value)
  })
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const grove = forest?.grove
  const forestCount = forest?.count
  const close = forest?.close
  const overview = forest?.overview
  const visit = forest?.visit
  const focus = forest?.focus
  const isForest = forest !== null
  const chooseRegion = useEffectEvent((region: RegionId) => onRegion?.(region))
  const chooseGrove = useEffectEvent((grove: number) => onGrove?.(grove))
  const resetView = useEffectEvent(() => onReset?.())
  const drawView = useEffectEvent((controller: Scene) => {
    const first = Boolean(
      forest &&
      !preview &&
      introduce &&
      !introduced.current &&
      !forestPreference('visited'),
    )
    controller.setView(bed, growth, forest, first && !reduced && !paused)
    controller.setMotion(!paused && !preview && !suspended, reduced)
    if (first) {
      introduced.current = true
      saveForestPreference('visited', true)
    }
  })

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReduced(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    let cancelled = false
    const element = host.current
    if (!element) return
    void import('./garden-renderer')
      .then(({ mountGardenScene }) => {
        if (cancelled) return
        const controller = mountGardenScene(
          element,
          () => {
            scene.current?.dispose()
            scene.current = null
            setState('fallback')
          },
          preview ? undefined : updateScale,
          { region: chooseRegion, grove: chooseGrove, reset: resetView },
        )
        if (!controller) {
          setState('fallback')
          return
        }
        scene.current = controller
        drawView(controller)
        setState('ready')
      })
      .catch(() => {
        if (cancelled) return
        scene.current?.dispose()
        scene.current = null
        setState('fallback')
      })
    return () => {
      cancelled = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [preview])

  useEffect(() => {
    if (scene.current) drawView(scene.current)
  }, [
    bed,
    growth,
    grove,
    forestCount,
    close,
    overview,
    visit,
    focus,
    introduce,
    paused,
    reduced,
    preview,
    suspended,
  ])

  useEffect(() => {
    if (state === 'fallback' && isForest && introduce)
      saveForestPreference('visited', true)
  }, [state, isForest, introduce])

  useEffect(() => {
    const controller = scene.current
    if (
      !controller ||
      !reveal ||
      state !== 'ready' ||
      played.current === reveal
    )
      return
    played.current = reveal
    if (reduced) return
    if (isForest) controller.revealForest(reveal)
    else
      controller.revealGrowth(
        bed,
        bedGrowth(reveal.from, bed),
        bedGrowth(reveal.to, bed),
      )
    return () => controller.stopReveal()
  }, [bed, isForest, grove, overview, reduced, reveal, state])

  useEffect(() => {
    if (!arrivals?.length || arrived.current === arrivals || state !== 'ready')
      return
    arrived.current = arrivals
    if (!reduced) scene.current?.revealArrivals(arrivals)
  }, [arrivals, reduced, state])

  return (
    <>
      {!preview && (toolbar || state === 'ready') && (
        <div className="garden-toolbar">
          {toolbar}
          {state === 'ready' && (
            <div
              className="camera-controls"
              role="group"
              aria-label="Garden camera"
            >
              {actions.map(([action, label, text]) => (
                <button
                  key={action}
                  type="button"
                  className="icon-button"
                  aria-label={label}
                  onClick={() => scene.current?.moveCamera(action)}
                >
                  {text}
                </button>
              ))}
              {forest && !reduced && (
                <button
                  className="button secondary motion-control"
                  type="button"
                  aria-label="Pause motion"
                  aria-pressed={paused}
                  onClick={toggleMotion}
                >
                  <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span>
                </button>
              )}
            </div>
          )}
          {soundControl}
        </div>
      )}
      <div
        className={forest ? 'bed-stage valley-stage' : 'bed-stage'}
        data-scale={preview ? undefined : scale}
      >
        <div
          className="garden-image"
          role="img"
          aria-label={
            !preview && scale === 'Space'
              ? 'Planet, moon and stars'
              : !preview && scale === 'Orbit'
                ? 'World globe'
                : forest
                  ? forest.overview || scale === 'Regions'
                    ? 'Forest overview'
                    : forest.close
                      ? 'Trailhead clearing'
                      : 'River valley, Grove ' + (forest.grove + 1)
                  : 'Garden bed ' + (bed + 1)
          }
          aria-describedby={descriptionId}
        >
          <span id={descriptionId} hidden>
            {description}
          </span>
          <div className="garden-canvas" ref={host} aria-hidden="true" />
          {state !== 'ready' && (
            <div className="garden-still" aria-hidden="true">
              {children}
              {reveal && (
                <span
                  className="still-watering"
                  key={`${reveal.from}-${reveal.to}`}
                />
              )}
            </div>
          )}
        </div>
      </div>
      {!preview && state === 'ready' && (
        <p className="world-scale" aria-live="polite">
          {scale}
        </p>
      )}
      {!preview && state === 'fallback' && (
        <p className="garden-fallback">
          Still view. Interactive 3D is unavailable in this browser.
        </p>
      )}
    </>
  )
}
