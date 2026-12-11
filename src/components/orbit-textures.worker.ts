import { paintOrbitTile, type OrbitTile } from './orbit-textures'

const tiles: [OrbitTile, number, number][] = [
  ['geography', 1280, 640],
  ['clouds', 768, 384],
  ['moon', 512, 256],
]

for (const [tile, width, height] of tiles) {
  const pixels = paintOrbitTile[tile](width, height)
  self.postMessage(
    { tile, width, height, pixels },
    { transfer: [pixels.buffer] },
  )
}
