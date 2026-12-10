import {
  fieldNotes,
  forestWildlife,
  groveTrees,
  wildlifePoint,
  type Point,
  type Resident,
} from '../forest'

export function ForestGuide({
  count,
  grove,
  onVisit,
}: {
  count: number
  grove: number
  onVisit: (grove: number, name: Resident, point: Point) => void
}) {
  const trees = new Map<Resident, { grove: number; point: Point }>()
  for (const index of new Set([grove, 0])) {
    for (const tree of groveTrees(count, index)) {
      if (!trees.has(tree.species))
        trees.set(tree.species, { grove: index, point: tree })
    }
  }
  const wildlife = forestWildlife(count).map(
    (animal) => [animal, { grove: 0, point: wildlifePoint(animal) }] as const,
  )

  return (
    <details className="forest-guide">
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
                    <li key={name}>
                      <div>
                        <strong>{name}</strong>
                        <p>{fieldNotes[name]}</p>
                      </div>
                      <button
                        className="text-button"
                        type="button"
                        aria-label={`Visit ${name}, Grove ${home + 1}`}
                        onClick={() => onVisit(home, name, point)}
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
