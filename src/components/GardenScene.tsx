import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { CameraAction, mountGardenScene } from './garden-renderer'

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
  children,
}: {
  bed: number
  growth: number
  description: string
  children: ReactNode
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const descriptionId = useId()
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>(
    'loading',
  )
  const drawInitialBed = useEffectEvent((controller: Scene) =>
    controller.setBed(bed, growth),
  )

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
        drawInitialBed(controller)
        setState('ready')
      })
      .catch(() => {
        if (!cancelled) setState('fallback')
      })
    return () => {
      cancelled = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [])

  useEffect(() => {
    scene.current?.setBed(bed, growth)
  }, [bed, growth])

  return (
    <>
      <div className="bed-stage">
        <div
          className="garden-image"
          role="img"
          aria-label={'Garden bed ' + (bed + 1)}
          aria-describedby={descriptionId}
        >
          <span id={descriptionId} hidden>
            {description}
          </span>
          <div className="garden-canvas" ref={host} aria-hidden="true" />
          {state !== 'ready' && (
            <div className="garden-still" aria-hidden="true">
              {children}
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
