import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { groveTree, sitePoint } from '../forest'
import { bedGrowth } from '../garden'
import { currentStage, discoveries, journeyStages } from '../journey'
import { regionGrove, regions, type Destination } from '../regions'
import { BedArt } from './BedArt'
import { ForestStill } from './ForestStill'
import { GardenScene } from './GardenScene'
import { Icon } from './Icon'
import { siteById, type SiteId } from '../world-progress'

export function Journey({
  count,
  onClose,
  onVisit,
}: {
  count: number
  onClose: () => void
  onVisit: (place: Destination) => void
}) {
  const current = currentStage(count)
  const [selected, select] = useState(current)
  const [discoveryId, selectDiscovery] = useState<SiteId | null>(null)
  const selectedSite = discoveryId && siteById(discoveryId)
  const frame = useRef<HTMLDialogElement>(null)
  const gesture = useRef<{ x: number; y: number } | null>(null)
  const stage = journeyStages[selected]
  const next = journeyStages[selected + 1]
  const status =
    selected === current ? 'Current' : stage.at <= count ? 'Reached' : 'Ahead'
  const nextDiscoveries = discoveries.filter(
    ({ at }) => at >= stage.at && (!next || at < next.at),
  )
  const toNext = next && Math.max(0, next.at - count)
  const art = useMemo(() => {
    if (selectedSite)
      return {
        grove: selectedSite.grove,
        count: selectedSite.at,
        close: false,
        focus: sitePoint(selectedSite.id, selectedSite.grove),
        overview: false,
      }
    if (stage.preview === 'bed') return null
    const region =
      regions.find((region) => region.id === stage.visit) ?? regions[0]
    return {
      grove: regionGrove(region),
      count: stage.at,
      close: false,
      focus: stage.preview === 'tree' ? groveTree(0, 0, 1) : null,
      overview: stage.at >= 100 || stage.preview === 'overview',
    }
  }, [selectedSite, stage])
  const bed = bedGrowth(stage.at, 0)

  useEffect(() => {
    const dialog = frame.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  function jump(index: number) {
    select(index)
    selectDiscovery(null)
  }

  function move(direction: number) {
    selectDiscovery(null)
    select((index) =>
      Math.max(0, Math.min(journeyStages.length - 1, index + direction)),
    )
  }

  function swipe(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current
    gesture.current = null
    if (!start || event.pointerType !== 'touch') return
    const distance = event.clientX - start.x
    if (
      Math.abs(distance) > 35 &&
      Math.abs(distance) > Math.abs(event.clientY - start.y) * 1.3
    )
      move(distance < 0 ? 1 : -1)
  }

  return (
    <dialog
      className="journey-sheet"
      ref={frame}
      aria-labelledby="journey-heading"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="journey-shell">
        <header className="journey-header">
          <div>
            <h2 id="journey-heading">Journey</h2>
            <p>
              {count.toLocaleString()}{' '}
              {count === 1 ? 'contribution' : 'contributions'}
            </p>
          </div>
          <button
            className="icon-button journey-close"
            type="button"
            onClick={onClose}
            aria-label="Close Journey"
          >
            <Icon name="close" />
          </button>
        </header>
        <div className="journey-layout">
          <nav className="journey-stages" aria-label="Journey stages">
            <ol>
              {journeyStages.map(({ name, at }, index) => (
                <li key={at}>
                  <button
                    type="button"
                    aria-current={index === selected ? 'step' : undefined}
                    onClick={() => jump(index)}
                  >
                    <span>{name}</span>
                    <span>
                      {at.toLocaleString()}
                      {at === 10000 ? '+' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <article className="journey-content" aria-labelledby="journey-stage">
            <select
              className="journey-stage-picker"
              aria-label="Jump to a stage"
              value={selected}
              onChange={(event) => jump(Number(event.target.value))}
            >
              {journeyStages.map(({ name, at }, index) => (
                <option key={at} value={index}>
                  {name} · {at.toLocaleString()}
                  {at === 10000 ? '+' : ''}
                </option>
              ))}
            </select>
            <div
              className="journey-stage-heading"
              aria-live="polite"
              aria-atomic="true"
            >
              <div>
                <span className="journey-status">{status}</span>
                <h3 id="journey-stage">{stage.name}</h3>
                <p>
                  {stage.at.toLocaleString()}
                  {stage.at === 10000 ? '+' : ''}{' '}
                  {stage.at === 1 ? 'contribution' : 'contributions'}
                </p>
                {status === 'Ahead' && (
                  <p className="journey-unlock-count">
                    {(stage.at - count).toLocaleString()} to unlock
                  </p>
                )}
              </div>
              {status !== 'Ahead' && (
                <button
                  className="button primary"
                  type="button"
                  onClick={() => onVisit(stage.visit)}
                >
                  Visit <span aria-hidden="true">↗</span>
                </button>
              )}
            </div>
            {selectedSite && (
              <div className="journey-discovery-preview">
                <div>
                  <strong>
                    {selectedSite.name} · {selectedSite.at.toLocaleString()}{' '}
                    contributions
                  </strong>
                  <p>{selectedSite.description}</p>
                </div>
                {count >= selectedSite.at && (
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => onVisit(`site:${selectedSite.id}`)}
                  >
                    Visit {selectedSite.name}
                  </button>
                )}
                <button
                  type="button"
                  className="text-button"
                  onClick={() => selectDiscovery(null)}
                >
                  Stage preview
                </button>
              </div>
            )}
            <div
              className="journey-preview"
              onPointerDown={(event) => {
                if (event.pointerType !== 'touch') return
                event.currentTarget.setPointerCapture(event.pointerId)
                gesture.current = { x: event.clientX, y: event.clientY }
              }}
              onPointerCancel={() => {
                gesture.current = null
              }}
              onPointerUp={swipe}
            >
              <GardenScene
                preview
                bed={0}
                growth={bed}
                description={
                  selectedSite
                    ? selectedSite.description
                    : stage.terrain + ' ' + stage.life
                }
                reveal={null}
                forest={art}
                introduce={false}
                paused
              >
                {art ? (
                  <ForestStill view={art} />
                ) : (
                  <BedArt bed={0} growth={bed} />
                )}
              </GardenScene>
            </div>
            <div
              className="journey-controls"
              role="group"
              aria-label="Browse stages"
            >
              <button
                className="button secondary"
                type="button"
                aria-label="Previous stage"
                disabled={selected === 0}
                onClick={() => move(-1)}
              >
                <Icon name="left" /> Previous
              </button>
              <p>
                {next ? (
                  toNext ? (
                    <>
                      <strong>{toNext.toLocaleString()}</strong> to {next.name}
                    </>
                  ) : (
                    <>Next stage reached</>
                  )
                ) : (
                  <>New groves keep forming.</>
                )}
              </p>
              <button
                className="button secondary"
                type="button"
                aria-label="Next stage"
                disabled={!next}
                onClick={() => move(1)}
              >
                Next <Icon name="right" />
              </button>
            </div>
            <dl className="journey-unlocks">
              <div>
                <dt>Terrain</dt>
                <dd>{stage.terrain}</dd>
              </div>
              <div>
                <dt>Trees and wildlife</dt>
                <dd>{stage.life}</dd>
              </div>
              <div>
                <dt>Explore</dt>
                <dd>{stage.explore}</dd>
              </div>
            </dl>
            {nextDiscoveries.length > 0 && (
              <section
                className="journey-discoveries"
                aria-label="Discoveries between stages"
              >
                <h4>Along the way</h4>
                <ul>
                  {nextDiscoveries.map((item) => (
                    <li key={item.name}>
                      <span>
                        {item.name} <small>· {item.at.toLocaleString()}</small>
                      </span>
                      <span>
                        {count >= item.at
                          ? 'Reached'
                          : `${(item.at - count).toLocaleString()} to go`}
                      </span>
                      {'id' in item && (
                        <button
                          className="text-button"
                          type="button"
                          aria-label={`Preview ${item.name}`}
                          aria-pressed={discoveryId === item.id}
                          onClick={() => {
                            selectDiscovery(
                              discoveryId === item.id ? null : item.id,
                            )
                            frame.current
                              ?.querySelector('.journey-preview')
                              ?.scrollIntoView({ block: 'nearest' })
                          }}
                        >
                          Preview
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>
        </div>
      </div>
    </dialog>
  )
}
