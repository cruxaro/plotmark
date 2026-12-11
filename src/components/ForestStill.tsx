import {
  clearing,
  forestWildlife,
  groveTrees,
  riverWidth,
  riverX,
  trailX,
  valleyEnd,
  valleyStart,
  wildlifePoint,
  type Resident,
} from '../forest'
import type { ForestView } from './garden-renderer'

const treeColors = {
  Oak: '#789557',
  Birch: '#a0af72',
  Pine: '#547850',
  Willow: '#879458',
}

export function ForestStill({ view }: { view: ForestView }) {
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
  const wildlife = grove === 0 ? forestWildlife(count) : []
  const bed = plot(clearing.x, clearing.z)
  const focus = view.focus && plot(view.focus.x, view.focus.z)
  const residents: Partial<Record<Resident, string>> = {
    Swallow: 'm-7 0 5 2 2-1 2 1 5-3',
    Butterflies: 'm0 0c-12-10-12 6 0 3c12 3 12-13 0-3Z',
    Rabbit: 'm-9 3q-2-8 8-9l3-8 3 1-1 8q9 6 0 10Z',
    Heron: 'm-7 3 11-6 3-10 8-2-7 5-2 8-8 5L1 15H-1l1-9Z',
    Deer: 'm-12-5h15l3-9 9-2 2 5-7 3-4 10 1 9H4L2 3H-7l-3 8h-3l2-12Z',
  }
  return (
    <svg
      className="forest-still-art"
      viewBox="35 48 610 360"
      aria-hidden="true"
    >
      <g fill="#bac3a9" opacity=".58">
        <path d="M117 108q11-13 24-8 13-14 29-5 18-4 29 13Z" />
        <path d="M460 98q11-15 32-8 22-16 43 0 15-3 23 10Z" />
      </g>
      <path d="m48 134 442-75 118 222-437 96Z" fill="#464837" />
      <path
        d="m48 126 442-75 118 222-437 96Z"
        fill={['#657952', '#77824f', '#61765b'][grove % 3]}
      />
      <path
        d="m48 126 144-25-26 83-67 40ZM275 88l127-22-41 72-53 7ZM171 369l88-20-44-64-84 4ZM470 96l20-45 118 222-68 17Z"
        fill="#506849"
        opacity=".66"
      />
      <polygon points={river} fill="#507f7c" stroke="#89966e" strokeWidth="5" />
      <polyline
        points={polygon(riverside(0.25, banks))}
        fill="none"
        stroke="#7ca49a"
        strokeWidth="3"
        strokeDasharray="4 13 8 21"
      />
      <polyline
        points={path}
        fill="none"
        stroke="#ad9a6a"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      {grove === 0 && (
        <g transform={`translate(${bed.x} ${bed.y})`}>
          <path d="m-36-11 62-10 17 24-62 12Z" fill="#c29c71" />
          <path d="m-36-11 17 26 62-12v7l-62 12-17-26Z" fill="#8c694d" />
          <path d="m-30-9 53-9 13 19-53 9Z" fill="#674c35" />
          <path
            d="M-19-10h4m10-2h4m10-3h4M-13-3h4m10-2h4m10-3h4"
            stroke="#9bae6c"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>
      )}
      {trees.map(({ x, z, species, size, slot }) => {
        const p = plot(x, z)
        const pine = species === 'Pine'
        return (
          <g key={slot} transform={`translate(${p.x} ${p.y}) scale(${size})`}>
            <ellipse
              cx="8"
              cy="1"
              rx="13"
              ry="4.7"
              fill="#374a36"
              opacity=".66"
            />
            <path
              d="M0 0v-27"
              stroke={species === 'Birch' ? '#d3c6a9' : '#6d533b'}
              strokeWidth={species === 'Birch' ? 2 : 4}
            />
            {pine ? (
              <path
                d="m0-47 11 15H7l9 12H9l10 11H-19l10-11h-7l9-12h-4Z"
                fill={treeColors[species]}
                stroke="#93a866"
              />
            ) : (
              <path
                d={
                  species === 'Willow'
                    ? 'm0-35 14 4 6 13-2 9-5-4-4 4-3-5-5 5-6-3-4 3-6-7-3-12 6-5Z'
                    : 'm0-41 12 3 8 9-3 9-7 7-12 1-12-4-5-8 5-14Z'
                }
                fill={treeColors[species]}
                stroke="#a0ac71"
              />
            )}
          </g>
        )
      })}
      {wildlife.map((animal) => {
        const { x, z } = wildlifePoint(animal)
        const p = plot(x, z)
        return (
          <path
            key={animal}
            transform={`translate(${p.x} ${p.y - (animal === 'Swallow' ? 42 : 8)})`}
            d={residents[animal]}
            fill={animal === 'Swallow' ? 'none' : '#d2bf91'}
            stroke="#ded0a8"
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
          stroke="#e3cc94"
          opacity=".9"
          strokeWidth="2"
          fill="none"
        />
      )}
    </svg>
  )
}
