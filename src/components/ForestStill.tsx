import { memo } from 'react'
import {
  clearing,
  sitePoint,
  groveWildlife,
  groveTrees,
  riverWidth,
  riverX,
  trailX,
  valleyEnd,
  valleyStart,
  wildlifePoint,
  type Resident,
} from '../forest'
import {
  overviewBank,
  overviewExtent,
  overviewRiver,
  overviewRiverWidth,
  overviewTrees,
} from '../landscape'
import { discoveriesIn } from '../world-progress'
import type { ForestView } from './garden-renderer'

const treeColors = {
  Oak: '#608348',
  Birch: '#bd9f5c',
  Pine: '#507853',
  Willow: '#6c9055',
  Alder: '#929e58',
  Fir: '#3e684c',
  Cedar: '#526a43',
  Yew: '#3e6850',
}

const OverviewStill = memo(function OverviewStill({
  count,
}: {
  count: number
}) {
  const extent = overviewExtent(count)
  const samples = Array.from(
    { length: 82 },
    (_, index) => (index * extent) / 81,
  )
  const plot = (x: number, distance: number) => ({
    x: 125 + x * 0.92 + distance * 0.64,
    y: 100 + x * 0.21 - distance * 0.43,
  })
  const polygon = (points: { x: number; y: number }[]) =>
    points.map(({ x, y }) => x + ',' + y).join(' ')
  const shape = (boundary: (distance: number, side: number) => number) => [
    ...samples.map((d) => plot(boundary(d, -1), d)),
    ...samples.toReversed().map((d) => plot(boundary(d, 1), d)),
  ]
  const borders = shape(overviewBank)
  const [minX, maxX] = [
    Math.min(...borders.map((point) => point.x)),
    Math.max(...borders.map((point) => point.x)),
  ]
  const [minY, maxY] = [
    Math.min(...borders.map((point) => point.y)),
    Math.max(...borders.map((point) => point.y)),
  ]
  const area = [minX - 8, minY - 8, maxX - minX + 16, maxY - minY + 16].join(
    ' ',
  )
  const dots = overviewTrees(count)
    .map(({ x, distance, size }) => {
      const p = plot(x, distance)
      return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}l.02 0m0-1v${(size * 1.24).toFixed(1)}`
    })
    .join('')
  return (
    <svg className="forest-still-art" aria-hidden="true" viewBox={area}>
      <polygon
        points={polygon(borders)}
        fill="#6f8e62"
        stroke="#a5a673"
        strokeWidth="1.6"
      />
      <polygon
        points={polygon(
          shape((d, side) => overviewRiver(d) + side * overviewRiverWidth(d)),
        )}
        fill="#8ab7bf"
      />
      <path
        d={dots}
        stroke="#456f50"
        strokeWidth="1.14"
        strokeLinecap="round"
      />
    </svg>
  )
})

export function ForestStill({ view }: { view: ForestView }) {
  if (view.overview) return <OverviewStill count={view.count} />
  const { grove, count } = view
  const plot = (x: number, z: number) => ({
    x: 335 + x * 14 + z * 3.15,
    y: 218 + z * 7 - x * 1.75,
  })
  const banks = Array.from(
    { length: valleyEnd - valleyStart + 1 },
    (_, i) => valleyStart + i,
  )
  const polygon = (points: { x: number; y: number }[]) =>
    points.map(({ x, y }) => `${x},${y}`).join(' ')
  const riverside = (side: number, depths: number[]) =>
    depths.map((z) => plot(riverX(grove, z) + riverWidth(grove, z) * side, z))
  const river = polygon([
    ...riverside(-1, banks),
    ...riverside(1, [...banks].reverse()),
  ])
  const path = polygon(banks.map((z) => plot(trailX(grove, z), z)))
  const trees = groveTrees(count, grove).sort(
    (first, second) => first.z - second.z,
  )
  const wildlife = groveWildlife(count, grove)
  const bed = plot(clearing.x, clearing.z)
  const focus = view.focus && plot(view.focus.x, view.focus.z)
  const residents: Partial<Record<Resident, string>> = {
    Swallow: 'm-7 0 5 2 2-1 2 1 5-3',
    Butterflies: 'm0 0c-12-10-12 6 0 3c12 3 12-13 0-3Z',
    Rabbit: 'm-9 3q-2-8 8-9l3-8 3 1-1 8q9 6 0 10Z',
    Heron: 'm-7 3 11-6 3-10 8-2-7 5-2 8-8 5L1 15H-1l1-9Z',
    Beaver: 'm-13 2 7-3q2-7 10-5l7 4-2 5H-6l-7 2Z',
    Fox: 'm-13 3 5-5 8 1 3-4 1-4 3 3 2-2v4l5 3-8 2-1 5H2l-1-4H-2l-3 4h-2l1-5-7 2Z',
    Owl: 'm-6-4 1-7 4 3 4-3 2 7q2 10-5 12-8-2-6-12Z',
    Elk: 'm-12-5h15l3-9 3-2 2-6 1 5 3-4-1 8-4 2-4 12 1 9H4L2 3H-7l-3 8h-3l2-12Z',
    Hawk: 'm-12 1 8-4 4 2 4-2 8 4-8-1-4 4-4-4Z',
    Deer: 'm-12-5h15l3-9 9-2 2 5-7 3-4 10 1 9H4L2 3H-7l-3 8h-3l2-12Z',
  }
  return (
    <svg
      className="forest-still-art"
      viewBox="35 48 610 360"
      aria-hidden="true"
    >
      <g fill="#bfbfbf" opacity=".58">
        <path d="M117 108q11-13 24-8 13-14 29-5 18-4 29 13Z" />
        <path d="M460 98q11-15 32-8 22-16 43 0 15-3 23 10Z" />
      </g>
      <path d="m48 134 442-75 118 222-437 96Z" fill="#464646" />
      <path
        d="m48 126 442-75 118 222-437 96Z"
        fill={['#727272', '#7c7c7c', '#707070'][grove % 3]}
      />
      <path
        d="m48 126 144-25-26 83-67 40ZM275 88l127-22-41 72-53 7ZM171 369l88-20-44-64-84 4ZM470 96l20-45 118 222-68 17Z"
        fill="#616161"
        opacity=".66"
      />
      <polygon points={river} fill="#b6b6b6" stroke="#959595" strokeWidth="5" />
      <polyline
        points={polygon(riverside(0.25, banks))}
        fill="none"
        stroke="#9b9b9b"
        strokeWidth="3"
        strokeDasharray="4 13 8 21"
      />
      <polyline
        points={path}
        fill="none"
        stroke="#9b9b9b"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      {grove === 0 && (
        <g transform={`translate(${bed.x} ${bed.y})`}>
          <path d="m-36-11 62-10 17 24-62 12Z" fill="#a1a1a1" />
          <path d="m-36-11 17 26 62-12v7l-62 12-17-26Z" fill="#6e6e6e" />
          <path d="m-30-9 53-9 13 19-53 9Z" fill="#505050" />
          <path
            d="M-19-10h4m10-2h4m10-3h4M-13-3h4m10-2h4m10-3h4"
            stroke="#a5a5a5"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>
      )}
      {trees.map(({ x, z, species, size, slot }) => {
        const p = plot(x, z)
        const pine = ['Pine', 'Fir', 'Cedar'].includes(species)
        return (
          <g key={slot} transform={`translate(${p.x} ${p.y}) scale(${size})`}>
            <ellipse
              cx="8"
              cy="1"
              rx="13"
              ry="4.7"
              fill="#454545"
              opacity=".66"
            />
            <path
              d="M0 0v-27"
              stroke={species === 'Birch' ? '#c7c7c7' : '#575757'}
              strokeWidth={species === 'Birch' ? 2 : 4}
            />
            {pine ? (
              <path
                d="m0-47 11 15H7l9 12H9l10 11H-19l10-11h-7l9-12h-4Z"
                fill={treeColors[species]}
                stroke="#9f9f9f"
              />
            ) : (
              <path
                d={
                  species === 'Willow'
                    ? 'm0-35 14 4 6 13-2 9-5-4-4 4-3-5-5 5-6-3-4 3-6-7-3-12 6-5Z'
                    : 'm0-41 12 3 8 9-3 9-7 7-12 1-12-4-5-8 5-14Z'
                }
                fill={treeColors[species]}
                stroke="#a5a5a5"
              />
            )}
          </g>
        )
      })}
      {wildlife.map((animal) => {
        const { x, z } = wildlifePoint(animal, grove)
        const p = plot(x, z)
        return (
          <path
            key={animal}
            transform={`translate(${p.x} ${p.y - (animal === 'Swallow' ? 42 : 8)})`}
            d={residents[animal]}
            fill={animal === 'Swallow' ? 'none' : '#c0c0c0'}
            stroke="#d0d0d0"
            strokeWidth="1.6"
          />
        )
      })}
      {focus && (
        <ellipse
          cx={focus.x}
          cy={focus.y + 3}
          rx="19"
          ry="8"
          stroke="#cdcdcd"
          opacity=".9"
          strokeWidth="2"
          fill="none"
        />
      )}
      {discoveriesIn(count, grove)
        .filter((site) => !('animal' in site))
        .map((site) => {
          const { x, z } = sitePoint(site.id, grove)
          const p = plot(x, z)
          return (
            <g key={site.id} transform={`translate(${p.x}, ${p.y})`}>
              {site.id === 'field' ||
              site.id === 'tractor' ||
              site.id === 'orchard' ? (
                <path
                  d="M-11 4L1 9 12 1 0-4Z"
                  fill="#ad9964"
                  stroke="#6f654b"
                  strokeWidth="1.3"
                />
              ) : (
                <path
                  d="M-8 5V-3L0-10 9-4V4L1 8Z"
                  fill="#b78861"
                  stroke="#665445"
                  strokeWidth="1.6"
                />
              )}
            </g>
          )
        })}
    </svg>
  )
}
