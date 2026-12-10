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
  children,
}: {
  bed: number
  growth: number
  description: string
  reveal: WateringRange | null
  forest: ForestView | null
  introduce: boolean
  paused: boolean
  toggleMotion: () => void
  children: ReactNode
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const introduced = useRef(false)
  const played = useRef<WateringRange | null>(null)
  const descriptionId = useId()
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>(
    'loading',
  )
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const drawView = useEffectEvent((controller: Scene) => {
    const first = Boolean(
      forest &&
      introduce &&
      !introduced.current &&
      !forestPreference('visited'),
    )
    controller.setView(bed, growth, forest, first && !reduced && !paused)
    controller.setMotion(!paused, reduced)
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
        const controller = mountGardenScene(element, () => {
          scene.current?.dispose()
          scene.current = null
          setState('fallback')
        })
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
  }, [])

  useEffect(() => {
    if (scene.current) drawView(scene.current)
  }, [bed, growth, forest, introduce, paused, reduced])

  useEffect(() => {
    if (state === 'fallback' && forest && introduce)
      saveForestPreference('visited', true)
  }, [state, forest, introduce])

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
    if (forest) controller.revealForest(reveal)
    else
      controller.revealGrowth(
        bed,
        bedGrowth(reveal.from, bed),
        bedGrowth(reveal.to, bed),
      )
    return () => controller.stopReveal()
  }, [bed, forest, reduced, reveal, state])

  return (
    <>
      <div className={forest ? 'bed-stage valley-stage' : 'bed-stage'}>
        <div
          className="garden-image"
          role="img"
          aria-label={
            forest
              ? forest.close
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
      {state === 'ready' && (
        <div className="garden-view-controls">
          <p>Drag to turn. Pinch to zoom.</p>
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
                aria-pressed={paused}
                onClick={toggleMotion}
              >
                Pause motion
              </button>
            )}
          </div>
        </div>
      )}
      {state === 'fallback' && (
        <p className="garden-fallback">
          Still view. Interactive 3D is unavailable in this browser.
        </p>
      )}
    </>
  )
}
