import { useRef } from 'react'
import {
  fieldNotes,
  forestHabitats,
  treeDiscoveries,
  TREES_PER_GROVE,
  groveTrees,
  wildlifePoint,
  type Point,
  type Resident,
} from '../forest'
import { GROWTH_PER_BED } from '../garden'

export function ForestGuide({
  count,
  grove,
  onVisit,
}: {
  count: number
  grove: number
  onVisit: (grove: number, name: Resident, point: Point) => void
}) {
  const guide = useRef<HTMLDetailsElement>(null)
  const trees = new Map<Resident, { grove: number; point: Point }>()
  const unlockedTrees = treeDiscoveries
    .filter(({ at }) => count >= at)
    .map(({ at }) => Math.floor((at - GROWTH_PER_BED - 1) / TREES_PER_GROVE))
  for (const index of new Set([grove, 0, ...unlockedTrees])) {
    for (const tree of groveTrees(count, index)) {
      if (!trees.has(tree.species))
        trees.set(tree.species, { grove: index, point: tree })
    }
  }
  const wildlife = forestHabitats(count)
    .sort((a, b) => Number(b.grove === grove) - Number(a.grove === grove))
    .map(
      ({ name, grove }) =>
        [name, { grove, point: wildlifePoint(name, grove) }] as const,
    )

  return (
    <details
      ref={guide}
      className="forest-guide"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && guide.current?.open) {
          event.stopPropagation()
          guide.current.open = false
          guide.current.querySelector('summary')?.focus()
        }
      }}
    >
      <summary>Field guide</summary>
      <div className="forest-guide-notes">
        {[
          { heading: 'Trees', entries: [...trees] },
          { heading: 'Wildlife', entries: wildlife },
        ].map(
          ({ heading, entries }) =>
            entries.length > 0 && (
              <div key={heading}>
                <h2>{heading}</h2>
                <ul>
                  {entries.map(([name, { grove: home, point }]) => (
                    <li key={name + home}>
                      <div>
                        <strong>{name}</strong>
                        <p>{fieldNotes[name]}</p>
                      </div>
                      <button
                        className="text-button"
                        type="button"
                        aria-label={`Visit ${name}, Grove ${home + 1}`}
                        onClick={() => {
                          if (guide.current) guide.current.open = false
                          onVisit(home, name, point)
                        }}
                      >
                        View <span aria-hidden="true">↗</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ),
        )}
      </div>
    </details>
  )
}
