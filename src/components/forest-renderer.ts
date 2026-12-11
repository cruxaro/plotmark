import { buildCountryside } from './countryside'
import { isWorldAnimal, worldDiscoveries } from '../world-progress'
import {
  groundColor,
  groveMapScale,
  grovePosition,
  mapGrovePoint,
  seaLevel,
  worldElevation,
} from '../landscape'
import {
  BufferGeometry,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  type Material,
} from 'three'
import {
  clearing,
  groveWildlife,
  groveCount,
  type Animal,
  groveTrees,
  riverWidth,
  riverX,
  scatter,
  trailX,
  valleyEnd,
  valleyStart,
  wildlifePoint,
  type ForestTree,
  type Point,
} from '../forest'
import { groveRegion, regionGrove, regions } from '../regions'

type XYZ = [number, number, number]
type Piece = (
  parent: Group,
  geometry: BufferGeometry,
  color: number | Material,
  position: XYZ,
  size: XYZ,
) => Mesh
type Assets = {
  box: BufferGeometry
  stone: BufferGeometry
  leaf: BufferGeometry
  stem: BufferGeometry
  circle: BufferGeometry
  piece: Piece
}

const namedGroves = new Set([
  ...regions.map(regionGrove),
  ...worldDiscoveries.map(({ grove }) => grove),
])

function mappedTerrain(grove: number) {
  return !namedGroves.has(grove)
}

function mapDatum(grove: number) {
  const { x, z } = grovePosition(grove)
  return worldElevation(x, z)
}

export function terrainHeight(
  grove: number,
  x: number,
  z: number,
  count = Infinity,
) {
  if (mappedTerrain(grove)) {
    const point = mapGrovePoint(grove, { x, z })
    return (
      (worldElevation(point.x, point.z) - mapDatum(grove)) /
        groveMapScale(grove) +
      0.3
    )
  }
  const shore = Math.abs(x - riverX(grove, z)) - riverWidth(grove, z)
  const phase = (grove % 29) * 1.65
  const variant = grove % 3
  const region = groveRegion(grove, count).at
  const hillside =
    (variant === 2 ? 0.28 : 0.56) + 0.25 * Math.sin(x * 0.34 + z * 0.18 + phase)
  const ridge =
    (region === 1000
      ? 6.2
      : region >= 2500
        ? 4.7
        : [2.55, 3.4, 0.87][variant]) *
    Math.exp(-((x + 13.9) ** 2 / 18 + (z + 7 + 3 * Math.sin(phase)) ** 2 / 65))
  const bluff =
    (region === 100
      ? 0.88
      : region >= 2500
        ? 4.6
        : [1.38, 2.65, 1.01][variant]) *
    Math.exp(-((x - 11.8) ** 2 / 22 + (z + 10 - 4 * Math.sin(phase)) ** 2 / 39))
  // Meet the neighboring reach on a common riverbank elevation.
  const seam =
    count >= 100
      ? Math.min(1, Math.max(0, Math.min(z - valleyStart, valleyEnd - z) / 5.5))
      : 1
  const bank =
    -0.32 +
    Math.min(1, Math.max(0, shore / 2.6)) *
      (0.67 + (hillside + ridge + bluff - 0.67) * seam)
  if (shore < 0) return bank + Math.max(-0.72, shore * 0.72)
  if (grove !== 0) return bank
  const rim = Math.min(
    1,
    Math.max(
      0,
      (Math.hypot((x - clearing.x) * 0.84, z - clearing.z) - 2.7) / 1.8,
    ),
  )
  return bank * rim + 0.23 * (1 - rim)
}

function edge(grove: number, z: number, side: number) {
  const taper = Math.max(0, Math.abs(z + 1) - 12)
  return (
    side * (16.7 - 0.28 * taper ** 1.5) +
    0.41 * Math.sin((z - grove * (valleyEnd - valleyStart)) * 0.91 + side)
  )
}

function colorMesh(vertices: number[], colors: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

type Facets = ReturnType<typeof makeFacets>

function makeFacets() {
  const vertices: number[] = []
  const colors: number[] = []
  const color = new Color()
  return {
    triangle(a: XYZ, b: XYZ, c: XYZ, tint: number, shade = 1) {
      vertices.push(...a, ...b, ...c)
      color.setHex(tint).multiplyScalar(shade)
      for (let index = 0; index < 3; index++)
        colors.push(color.r, color.g, color.b)
    },
    geometry: () => colorMesh(vertices, colors),
  }
}

function makeMappedLandscape(grove: number) {
  const land = makeFacets()
  const water = makeFacets()
  const path = makeFacets()
  const extent = 43
  const cells = 32
  const step = (extent * 2) / cells
  const level = (seaLevel - mapDatum(grove)) / groveMapScale(grove) + 0.34
  const rows: XYZ[][] = Array.from({ length: cells + 1 }, (_, r) =>
    Array.from({ length: cells + 1 }, (_, c) => {
      const x = -extent + c * step
      const z = -extent + r * step
      return [x, terrainHeight(grove, x, z), z]
    }),
  )
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const [a, b, d, e] = [
        rows[r][c],
        rows[r][c + 1],
        rows[r + 1][c],
        rows[r + 1][c + 1],
      ]
      const point = mapGrovePoint(grove, { x: a[0], z: a[2] })
      const tone = groundColor(
        point.x,
        point.z,
        worldElevation(point.x, point.z),
      )
      const grain = 0.92 + 0.17 * scatter(r * 237 + c + grove)
      land.triangle(a, d, b, tone, grain)
      land.triangle(b, d, e, tone, 2 - grain)
    }
  }
  if (rows.some((row) => row.some(([, height]) => height < level))) {
    const corners: XYZ[] = [
      [-extent, level, -extent],
      [-extent, level, extent],
      [extent, level, -extent],
      [extent, level, extent],
    ]
    water.triangle(corners[0], corners[1], corners[2], 0x77a9ae)
    water.triangle(corners[2], corners[1], corners[3], 0x77a9ae)
  }
  for (let i = 0; i < 29; i++) {
    const z = -25 + i * 1.8
    const part = (depth: number, side: number): XYZ => {
      const x = trailX(grove, depth) + side * 0.45
      return [x, terrainHeight(grove, x, depth) + 0.12, depth]
    }
    const a = part(z, -1)
    const b = part(z, 1)
    const d = part(z + 1.8, -1)
    const e = part(z + 1.8, 1)
    if ([a, b, d, e].some(([, height]) => height < level + 0.07)) continue
    path.triangle(a, d, b, 0xaea285)
    path.triangle(b, d, e, 0xaea285, 0.95)
  }
  return [land.geometry(), water.geometry(), path.geometry()]
}

function makeLandscape(grove: number, count: number, distant = false) {
  if (mappedTerrain(grove)) return makeMappedLandscape(grove)
  const land = makeFacets()
  const river = makeFacets()
  const trail = makeFacets()
  const contour = grove % 3
  const depth = distant ? 14 : 44
  const height = (x: number, z: number) => terrainHeight(grove, x, z, count)
  function row(z: number): XYZ[] {
    const center = riverX(grove, z)
    const width = riverWidth(grove, z)
    const west = center - width
    const east = center + width
    const segments = [
      [edge(grove, z, -1), west, 20],
      [west, east, 5],
      [east, edge(grove, z, 1), 15],
    ]
    const columns = segments.flatMap(([start, end, cells]) =>
      Array.from(
        { length: cells },
        (_, column) => start + (column / cells) * (end - start),
      ),
    )
    columns.push(edge(grove, z, 1))
    return columns.map((x) => [x, height(x, z), z])
  }

  const rows = Array.from({ length: depth + 1 }, (_, i) =>
    row(valleyStart + ((valleyEnd - valleyStart) * i) / depth),
  )
  const biome = groveRegion(grove, count).at
  const grass = (
    grove >= 207 && grove <= 244
      ? [0x9a9250, 0xa5a35c, 0xaca361]
      : biome >= 2500
        ? [0x718b59, 0x849463, 0x718964]
        : [0x728e4a, 0x839557, 0x7a9658]
  )[contour]
  const ridge = [0x7b9063, 0x718764, 0x758b5c][contour]
  const shore = [0xac9e73, 0xb4a67a, 0xae9867][contour]
  const bankTints = [0x625741, 0x656046, 0x6d684a, 0x5a6346]
  for (let r = 0; r < depth; r++) {
    const near = rows[r]
    const far = rows[r + 1]
    for (let c = 0; c < near.length - 1; c++) {
      const random = scatter(r * 131 + c * 17 + contour * 31)
      const h = near[c][1]
      const color =
        c >= 19 && c <= 26 && h < 0.025 ? shore : h > 1 ? ridge : grass
      if ((c + r) % 2) {
        land.triangle(near[c], far[c], far[c + 1], color, 0.93 + random * 0.14)
        land.triangle(
          near[c],
          far[c + 1],
          near[c + 1],
          color,
          1.055 - random * 0.11,
        )
      } else {
        land.triangle(near[c], far[c], near[c + 1], color, 0.93 + random * 0.14)
        land.triangle(
          far[c],
          far[c + 1],
          near[c + 1],
          color,
          1.055 - random * 0.11,
        )
      }
    }
    shelf(land, near[0], far[0], bankTints[r % 4])
    shelf(land, far.at(-1)!, near.at(-1)!, bankTints[(r + 2) % 4])

    const z = near[0][2]
    const next = far[0][2]
    const wet = (d: number, part: number): XYZ => [
      riverX(grove, d) + part * (riverWidth(grove, d) + 0.075),
      -0.312,
      d,
    ]
    const tints = [0x80b2b3, 0x598d9d, 0x598d9d, 0x669da8, 0x8bb5ac]
    for (let pass = 0; pass < 5; pass++) {
      const left = -1 + (pass / 5) * 2
      const right = left + 0.4
      const shade = 0.91 + scatter(r * 27 + pass) * 0.17
      river.triangle(
        wet(z, left),
        wet(next, left),
        wet(z, right),
        tints[pass],
        shade,
      )
      river.triangle(
        wet(next, left),
        wet(next, right),
        wet(z, right),
        tints[pass],
        shade * 1.035,
      )
    }
  }
  for (let c = 0; c < rows[0].length - 1; c++) {
    const last = rows[depth]
    shelf(land, rows[0][c + 1], rows[0][c], bankTints[c % 4])
    shelf(land, last[c], last[c + 1], bankTints[(c + 2) % 4])
  }

  function path(point: (t: number) => Point, length: number, width: number) {
    function sides(t: number) {
      const { x, z } = point(t)
      const previous = point(t - 0.005)
      const next = point(t + 0.005)
      const distance = Math.hypot(next.x - previous.x, next.z - previous.z)
      const taper = width * (0.89 + 0.11 * Math.sin(t * 24))
      const dx = ((next.z - previous.z) / distance) * taper
      const dz = ((previous.x - next.x) / distance) * taper
      return [-1, 1].map((sign) => {
        const px = x + dx * sign
        const pz = z + dz * sign
        return [px, height(px, pz) + 0.092, pz] as XYZ
      })
    }
    const colors = [0x8d994c, 0x9aad66, 0x929292, 0x8c8c8c]
    for (let i = 0; i < length; i++) {
      const [left, right] = sides(i / length)
      const [nextLeft, nextRight] = sides((i + 1) / length)
      const tint = colors[Math.floor(scatter(i * 21 + 7) * colors.length)]
      trail.triangle(left, nextLeft, right, tint)
      trail.triangle(nextLeft, nextRight, right, tint, 0.97)
    }
  }
  path(
    (t) => {
      const z = valleyStart + 0.32 + (valleyEnd - valleyStart - 0.64) * t
      return { x: trailX(grove, z), z }
    },
    105,
    0.51,
  )
  if (grove === 0) {
    const exit = 7.95
    path(
      (t) => ({
        x: clearing.x + (trailX(0, exit) - clearing.x) * t,
        z:
          clearing.z +
          1.8 +
          (exit - clearing.z - 1.8) * t +
          0.75 * Math.sin(t * Math.PI),
      }),
      32,
      0.34,
    )
  }
  return [land.geometry(), river.geometry(), trail.geometry()]
}

function shelf(facets: Facets, a: XYZ, b: XYZ, color: number) {
  const foot = ([x, , z]: XYZ): XYZ => [x * 0.976, -1.65, (z + 1) * 0.973 - 1]
  facets.triangle(a, foot(a), b, color)
  facets.triangle(b, foot(a), foot(b), color, 0.83)
}

function treeParts(
  tree: ForestTree,
  add: (
    geometry: string,
    tint: number,
    location: XYZ,
    size: XYZ,
    tilt?: number,
    angle?: number,
  ) => void,
) {
  const turn = tree.slot * 2.399
  const fir = tree.species === 'Fir'
  const cedar = tree.species === 'Cedar'
  if (tree.species === 'Pine' || fir || cedar) {
    add('stem', 0x735441, [0, 1.5, 0], [0.16, 3, 0.16])
    for (let r = 0; r < 4; r++) {
      const width = (fir ? 0.93 : cedar ? 1.54 : 1.29) - r * 0.19
      add(
        'cone',
        [0x385d43, 0x446b49, 0x508051, 0x638e57][r],
        [0.06 * r, 1.62 + r * (fir ? 0.86 : 0.69), 0],
        [width, (cedar ? 1.2 : 1.73) - r * 0.12, width * 0.94],
        0.03,
        turn + r * 0.56,
      )
    }
    return
  }
  const willow = tree.species === 'Willow'
  const birch = tree.species === 'Birch' || tree.species === 'Alder'
  const low = tree.species === 'Yew'
  const bark = willow ? 0x675037 : birch ? 0xddd1ac : 0x654635
  add(
    'stem',
    bark,
    [0, 1.16, 0],
    [birch ? 0.11 : 0.22, 2.35, birch ? 0.11 : 0.22],
    willow ? -0.18 : 0.035,
  )
  if (birch) {
    for (let r = 0; r < 5; r++) {
      const angle = r * 2.1
      add(
        'box',
        0x385d43,
        [Math.cos(angle) * 0.085, 0.47 + r * 0.29, Math.sin(angle) * 0.085],
        [0.11, 0.037, 0.06],
        0.18,
        -angle,
      )
    }
  }
  const tints = willow
    ? [0x76964f, 0x8da35e, 0x9aad66, 0x675037]
    : birch
      ? [0x8d994c, 0xbe9b51, 0xd2ae5c, 0x929b57]
      : [0x4c7448, 0x739352, 0x8ca15a, 0x57784a]
  for (let r = 0; r < (willow ? 7 : 5); r++) {
    const angle = turn + r * 2.399
    const radius = willow ? 1.08 : birch ? 0.64 : 0.89
    const x = Math.cos(angle) * radius + (willow ? 0.24 : 0)
    const z = Math.sin(angle) * radius
    const y = (low ? 1.4 : 2.35) + (birch ? (r % 3) * 0.43 : (r % 3) * 0.21)
    if (r < 3)
      add(
        'stem',
        bark,
        [x * 0.43, y - 0.48, z * 0.43],
        [0.11, 1.3, 0.11],
        -0.56,
        -angle,
      )
    add(
      'leaf',
      tints[r % 4],
      [x, y, z],
      willow
        ? [0.54, 1.24 + (r % 3) * 0.14, 0.55]
        : birch
          ? [0.66, 0.72, 0.61]
          : [0.97, 0.72, 0.88],
      willow ? 0.13 : 0.19,
      angle,
    )
  }
  add(
    'leaf',
    tints[2],
    [willow ? 0.2 : 0, birch ? 3.59 : low ? 2.26 : 3.34, 0],
    birch ? [0.69, 0.85, 0.63] : [1.07, 0.75, 1.04],
    0.08,
    turn,
  )
}

export function makeForestArt(assets: Assets) {
  const { box, stone, leaf, stem, circle, piece } = assets
  const cone = new ConeGeometry(1, 1, 7)
  const geometries = { box, stone, leaf, stem, cone }
  const root = new Group()
  const landMaterial = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 1,
  })
  const waterMaterial = new MeshBasicMaterial({ vertexColors: true })
  const scatterMaterial = new MeshStandardMaterial({
    color: 0xffffff,
    flatShading: true,
    roughness: 1,
  })
  const shadow = new MeshBasicMaterial({
    color: 0x344636,
    opacity: 0.17,
    transparent: true,
    depthWrite: false,
  })
  const cloud = new MeshBasicMaterial({
    color: 0xf3f0dc,
    opacity: 0.43,
    transparent: true,
    depthWrite: false,
  })
  let terrain: Mesh[] = []
  let batches: InstancedMesh[] = []
  let staticBatches: InstancedMesh[] = []
  const still = new Group()
  const population = new Group()
  const countryside = new Group()
  const atmosphere = new Group()
  const waterLines = new Group()
  const highlight = new Group()
  root.add(still, countryside, population, atmosphere, waterLines, highlight)
  const motion: ((time: number) => void)[] = []
  let groveIndex: number | null = null
  let shownCount = 0
  let neighbours = ''
  let terrainKey = ''

  function bake(group: Group, track = staticBatches) {
    group.updateMatrixWorld(true)
    const parts = new Map<string, Mesh[]>()
    group.traverse((object) => {
      if (!(object instanceof Mesh)) return
      const item = object
      const material = item.material as Material
      const key = item.geometry.uuid + material.uuid
      const list = parts.get(key) ?? []
      list.push(item)
      parts.set(key, list)
    })
    group.clear()
    for (const list of parts.values()) {
      const { geometry, material } = list[0]
      const mesh = new InstancedMesh(geometry, material, list.length)
      list.forEach((item, index) => {
        mesh.setMatrixAt(index, item.matrixWorld)
      })
      mesh.instanceMatrix.needsUpdate = true
      track.push(mesh)
      group.add(mesh)
    }
  }

  function clearTerrain() {
    for (const mesh of staticBatches) mesh.dispose()
    staticBatches = []
    for (const mesh of terrain) {
      mesh.geometry.dispose()
      mesh.removeFromParent()
    }
    terrain = []
    still.clear()
    atmosphere.clear()
    waterLines.clear()
  }

  function clearTrees() {
    for (const batch of batches) {
      batch.dispose()
      batch.removeFromParent()
    }
    batches = []
    population.clear()
    countryside.clear()
    highlight.clear()
    motion.length = 0
  }

  function place(grove: number, count: number) {
    clearTrees()
    const region = groveRegion(grove, count)
    const adjacent =
      count >= 100 && !mappedTerrain(grove) && grove === 0
        ? [grove - 1, grove + 1].filter(
            (index) =>
              index >= 0 && index < groveCount(count) && !mappedTerrain(index),
          )
        : []
    const nextNeighbours = adjacent.join(',')
    const discoveries = [72, 360, 7500].filter((at) => count >= at).length
    const key = region.id + discoveries
    if (
      grove !== groveIndex ||
      nextNeighbours !== neighbours ||
      key !== terrainKey
    ) {
      neighbours = nextNeighbours
      terrainKey = key
      clearTerrain()
      groveIndex = grove
      terrain = [grove, ...adjacent].flatMap((tile) =>
        makeLandscape(tile, count, tile !== grove).map((geometry, index) => {
          const mesh = new Mesh(
            geometry,
            index === 1 ? waterMaterial : landMaterial,
          )
          mesh.position.z = (grove - tile) * (valleyEnd - valleyStart)
          root.add(mesh)
          return mesh
        }),
      )
      details(grove, count)
      bake(still)
      bake(waterLines)
    }
    shownCount = count
    const instanceParts = new Map<
      string,
      { tint: number; object: Object3D }[]
    >()
    const trees = groveTrees(count, grove)
    for (const tile of adjacent) {
      const offset = (grove - tile) * (valleyEnd - valleyStart)
      for (const tree of groveTrees(count, tile).filter(
        ({ slot }) => slot % 3 === 0,
      )) {
        const y = terrainHeight(tile, tree.x, tree.z, count)
        const pine = ['Pine', 'Fir', 'Cedar'].includes(tree.species)
        const height = tree.size * (pine ? 2.7 : 1.43)
        batch(
          pine ? 'cone' : 'leaf',
          0x5a7e58,
          [tree.x, y + height * 0.68, tree.z + offset],
          [tree.size * 0.91, height, tree.size],
        )
      }
    }
    function batch(
      geometry: string,
      tint: number,
      location: XYZ,
      size: XYZ,
      tilt = 0,
      angle = 0,
    ) {
      const object = new Object3D()
      object.position.set(...location)
      object.scale.set(...size)
      object.rotation.set(0, angle, tilt, 'YZX')
      object.updateMatrix()
      const parts = instanceParts.get(geometry) ?? []
      parts.push({ tint, object })
      instanceParts.set(geometry, parts)
    }
    for (const tree of trees) {
      const ground = terrainHeight(grove, tree.x, tree.z, count)
      piece(
        population,
        circle,
        shadow,
        [tree.x + tree.size * 0.52, ground + 0.045, tree.z + tree.size * 0.36],
        [tree.size * 1.59, tree.size * 0.99, 1],
      ).rotation.x = -Math.PI / 2
      treeParts(tree, (geometry, tint, [x, y, z], size, tilt, angle) => {
        batch(
          geometry,
          tint,
          [
            tree.x + x * tree.size,
            ground + y * tree.size,
            tree.z + z * tree.size,
          ],
          size.map((axis) => axis * tree.size) as XYZ,
          tilt,
          angle,
        )
      })
    }
    const color = new Color()
    for (const [shape, parts] of instanceParts) {
      const mesh = new InstancedMesh(
        geometries[shape as keyof typeof geometries],
        scatterMaterial,
        parts.length,
      )
      parts.forEach(({ tint, object }, i) => {
        mesh.setMatrixAt(i, object.matrix)
        mesh.setColorAt(i, color.setHex(tint))
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      population.add(mesh)
      batches.push(mesh)
    }

    for (const fog of atmosphere.children) {
      const x: number = fog.userData.baseX
      motion.push((time) => {
        fog.position.x = x + Math.sin(time * 0.18 + fog.position.z) * 0.66
      })
    }
    for (const animal of groveWildlife(count, grove)) {
      if (!isWorldAnimal(animal)) addAnimal(animal, grove, count)
    }
    buildCountryside(
      { box, stone, leaf, stem, cone, piece },
      countryside,
      population,
      motion,
      grove,
      count,
      (x, z) => terrainHeight(grove, x, z, count),
    )
    bake(countryside, batches)
  }

  function details(grove: number, count: number) {
    const region = groveRegion(grove, count).at
    const ground = (x: number, z: number) => terrainHeight(grove, x, z, count)
    for (let i = 0; i < 80; i++) {
      const z = -15.5 + scatter(i * 33 + 19) * 29.4
      const x = -15 + scatter(i * 69 + (grove % 1009)) * 30
      if (
        Math.abs(x - riverX(grove, z)) < riverWidth(grove, z) + 0.38 ||
        Math.abs(x - trailX(grove, z)) < 0.73
      )
        continue
      if (
        grove === 0 &&
        Math.hypot((x - clearing.x) * 0.83, z - clearing.z) < 2.3
      )
        continue
      const size = 0.11 + scatter(i * 17 + 30) * (i % 5 ? 0.31 : 0.91)
      const rock = i % 5 === 0
      piece(
        still,
        rock ? stone : cone,
        rock
          ? [0x998e77, 0xcfad86, 0x8f8d71][i % 3]
          : [0x7a9c5e, 0x88a263, 0x688b50][i % 3],
        [x, ground(x, z) + size * 0.21, z],
        rock
          ? [size, size * 0.54, size * 0.73]
          : [size * 0.45, size * 1.62, size * 0.37],
      ).rotation.set(0, i * 0.71, rock ? 0.1 : 0.28)
    }

    if (count >= 42) {
      for (let i = 0; i < 16; i++) {
        const z = -12 + scatter(i * 67 + grove) * 22
        const x = trailX(grove, z) + (i % 2 ? 1.25 : -1.3)
        const y = ground(x, z)
        if (i % 3) {
          for (const side of [-1, 1]) {
            for (let leafIndex = 0; leafIndex < 4; leafIndex++) {
              piece(
                still,
                leaf,
                0x4d7b49 + leafIndex * 0x030200,
                [
                  x + side * (0.08 + leafIndex * 0.049),
                  y + 0.09 + leafIndex * 0.027,
                  z,
                ],
                [0.075, 0.037, 0.039],
              ).rotation.z = side * 0.31
            }
          }
        } else {
          piece(still, stem, 0xd4c1a3, [x, y + 0.08, z], [0.036, 0.16, 0.036])
          piece(still, leaf, 0xaa6551, [x, y + 0.15, z], [0.14, 0.062, 0.14])
        }
      }
    }
    const reeds = mappedTerrain(grove) ? 0 : grove % 3 === 2 ? 39 : 21
    for (let i = 0; i < reeds; i++) {
      const z = -14 + i * (27 / (reeds - 1)) + scatter(i * 18) * 0.47
      const side = i % 4 === 0 ? -1 : 1
      const x = riverX(grove, z) + side * (riverWidth(grove, z) + 0.3)
      const y = ground(x, z)
      for (let blade = -1; blade <= 1; blade++) {
        const h = 0.32 + scatter(i * 37 + blade) * 0.43
        piece(
          still,
          cone,
          blade ? 0x739352 : 0x9ca95c,
          [x + blade * 0.135, y + h * 0.45, z + blade * 0.14],
          [0.052, h, 0.055],
        ).rotation.z = blade * -0.32
        if (blade === 0 && i % 3 === 0)
          piece(
            still,
            leaf,
            0x998e77,
            [x, y + h * 0.9, z],
            [0.055, 0.107, 0.053],
          )
      }
    }

    const ripples = mappedTerrain(grove) ? 0 : 28
    for (let i = 0; i < ripples; i++) {
      const z = -15.8 + scatter(i * 431 + 41) * 29.7
      const x =
        riverX(grove, z) +
        (scatter(i * 125 + 7) - 0.5) * riverWidth(grove, z) * 1.55
      const tint = i % 4 ? 0x98c1be : 0xd2ae5c
      piece(
        waterLines,
        box,
        tint,
        [x, -0.296, z],
        [i % 4 ? 0.05 : 0.09, 0.01, 0.32 + scatter(i * 89) * 0.91],
      ).rotation.y = (riverX(grove, z + 0.2) - riverX(grove, z - 0.2)) * 1.48
    }

    for (const [x, y, z, width] of [
      [-9.5, 4.3, -12.1, 2.6],
      [12.5, 5.1, -12.8, 2.5],
      [15, 5.9, 4.8, 1.65],
    ]) {
      const puff = new Group()
      puff.position.set(x, y, z)
      puff.userData.baseX = x
      atmosphere.add(puff)
      piece(puff, leaf, cloud, [0, 0, 0], [width, 0.31, 0.97])
      piece(
        puff,
        leaf,
        cloud,
        [-width * 0.51, 0.24, 0.11],
        [width * 0.41, 0.41, 0.73],
      )
    }

    if (grove === 0) {
      const flowers = wildlifePoint('Butterflies')
      for (let i = 0; i < 15; i++) {
        const angle = i * 2.399
        const radius = 0.19 + scatter(i * 97 + 11) * 1.35
        const x = flowers.x + Math.cos(angle) * radius
        const z = flowers.z + Math.sin(angle) * radius * 0.8
        const y = ground(x, z)
        const h = 0.13 + scatter(i * 731) * 0.26
        piece(
          still,
          stem,
          0x577c53,
          [x, y + h * 0.5, z],
          [0.023, h, 0.023],
        ).rotation.z = 0.22
        piece(
          still,
          leaf,
          [0xe8d683, 0xf0d7cf, 0xcfad86][i % 3],
          [x - h * 0.095, y + h, z],
          [0.092, 0.053, 0.09],
        )
      }
      const x = clearing.x - 2.57
      const z = clearing.z + 1.7
      const y = ground(x, z)
      piece(
        still,
        box,
        0x686868,
        [x, y + 0.45, z],
        [0.11, 0.9, 0.12],
      ).rotation.z = 0.05
      piece(
        still,
        box,
        0x9c9c9c,
        [x + 0.02, y + 0.78, z],
        [0.68, 0.24, 0.09],
      ).rotation.z = 0.05
    }
    if (count >= 72 && grove === 2) {
      for (let i = 0; i < 7; i++) {
        const z = 5.2 + i * 0.47
        const x = riverX(grove, z) - riverWidth(grove, z) - 0.52
        piece(
          still,
          stone,
          0xc7bb97,
          [x, ground(x, z) + 0.05, z],
          [0.31, 0.14, 0.23],
        )
      }
    }
    if (region === 100 && grove === regionGrove(regions[1])) {
      const z = 1.9
      const x = riverX(grove, z) - riverWidth(grove, z) - 0.33
      piece(
        still,
        stone,
        0x525252,
        [x, ground(x, z) + 0.17, z],
        [0.87, 0.44, 0.71],
      )
      for (let i = 0; i < 10; i++) {
        piece(
          still,
          stem,
          i % 2 ? 0x686868 : 0x838383,
          [
            x + (scatter(i + 79) - 0.5) * 0.93,
            ground(x, z) + 0.24 + scatter(i + 2) * 0.26,
            z + (scatter(i + 27) - 0.5) * 0.8,
          ],
          [0.058, 0.99, 0.058],
        ).rotation.set(0, i * 1.71, Math.PI * 0.44, 'YZX')
      }
    }
    if (region === 500) {
      for (let i = 0; i < 18; i++) {
        const z = -13 + scatter(i * 97 + 23) * 26
        const x = trailX(grove, z) - (1.6 + scatter(i * 15) * 4)
        piece(
          still,
          leaf,
          i % 2 ? 0x535353 : 0x4b4b4b,
          [x, ground(x, z) + 0.12, z],
          [0.48, 0.17, 0.36],
        ).rotation.y = i * 0.61
      }
      for (let i = 0; i < 34; i++) {
        const t = i / 33
        const z = -9 + t * 12.4
        const x = -14 + t * (riverX(grove, 3.4) + 12.5) + Math.sin(t * 9) * 0.55
        const y = ground(x, z)
        piece(still, stone, 0xa0a0a0, [x, y + 0.019, z], [0.62, 0.085, 0.52])
        if (i % 3 === 0)
          piece(
            still,
            stone,
            0x626262,
            [x + 0.42, y + 0.065, z + 0.22],
            [0.29, 0.18, 0.27],
          )
      }
    }
    if ((count >= 360 && grove === 14) || region >= 2500) {
      const z = 2.67
      const x = trailX(grove, z) - 2.9
      const y = ground(x, z)
      piece(
        still,
        stem,
        0x535353,
        [x, y + 0.19, z],
        [0.29, 3.12, 0.29],
      ).rotation.z = Math.PI / 2 - 0.11
      piece(
        still,
        stem,
        0xa7a7a7,
        [x + 1.51, y + 0.33, z],
        [0.22, 0.09, 0.22],
      ).rotation.z = Math.PI / 2 - 0.11
      for (let i = 0; i < 19; i++) {
        const z = -12 + scatter(i * 19) * 24
        const x =
          trailX(grove, z) + (i % 2 ? 1 : -1) * (1.6 + scatter(i * 67) * 2.9)
        piece(
          still,
          leaf,
          i % 2 ? 0x735441 : 0x696969,
          [x, ground(x, z) + 0.19, z],
          [0.24, 0.25, 0.42],
        ).rotation.y = i * 0.63
      }
    }
    if (count >= 7500 && grove === 311) {
      for (let i = 0; i < 25; i++) {
        const z = -4 + i * 0.61
        const x = trailX(grove, z) + 2.1 + Math.sin(i * 0.13)
        piece(
          still,
          stone,
          0x959595,
          [x, ground(x, z) + 0.014, z],
          [0.42, 0.06, 0.43],
        )
      }
    }
  }

  function addAnimal(animal: Animal, grove: number, count: number) {
    const { x, z } = wildlifePoint(animal, grove)
    const group = new Group()
    group.position.set(x, terrainHeight(grove, x, z, count), z)
    population.add(group)
    const form = (tint: number, at: XYZ, size: XYZ, geometry = stone) =>
      piece(group, geometry, tint, at, size)

    if (animal === 'Swallow' || animal === 'Butterflies' || animal === 'Hawk') {
      const bird = animal !== 'Butterflies'
      const raptor = animal === 'Hawk'
      const flocks = bird ? 1 : 3
      for (let i = 0; i < flocks; i++) {
        const wings = new Group()
        const step = i * 2.1
        group.add(wings)
        const tone = bird ? 0x3a474d : [0xe8b054, 0xf1cb73, 0xc98a6e][i]
        const span = raptor ? 0.79 : bird ? 0.45 : 0.15
        const elevation = raptor ? 5.7 : bird ? 4.35 : 0.52
        piece(
          wings,
          stone,
          bird ? 0x4c7448 : 0x5d5d5d,
          [0, 0, 0],
          [span * 0.27, span * 0.21, span * 0.72],
        )
        const feathers = [-1, 1].map((side) => {
          const hinge = new Group()
          wings.add(hinge)
          piece(
            hinge,
            stone,
            tone,
            [side * span * 0.62, 0, 0.04],
            [span * 0.81, 0.029, span * 0.48],
          ).rotation.y = side * -0.43
          return hinge
        })
        motion.push((time) => {
          const t = time * (bird ? 0.38 : 1.05) + step
          wings.position.set(
            Math.cos(t) * (bird ? 1.8 : 0.65),
            elevation + Math.sin(t * 2.4) * 0.16,
            Math.sin(t) * (bird ? 1.65 : 0.48),
          )
          wings.rotation.y = -t
          feathers.forEach((hinge, side) => {
            hinge.rotation.z =
              (side ? 1 : -1) * Math.sin(time * (bird ? 8.5 : 13) + step) * 0.62
          })
        })
      }
      return
    }

    if (animal === 'Beaver') {
      group.position.y = -0.26
      form(0x606060, [0, 0.19, 0], [0.27, 0.23, 0.43], leaf)
      form(0x998e77, [0, 0.29, 0.34], [0.19, 0.19, 0.23])
      form(0x484848, [0, 0.06, -0.52], [0.19, 0.055, 0.32]).rotation.y = 0.25
      form(0xcacaca, [0, 0.19, 0.52], [0.056, 0.053, 0.025], box)
      motion.push((time) => {
        group.rotation.y = 0.42 + Math.sin(time * 0.61) * 0.17
      })
      return
    }

    if (animal === 'Fox') {
      group.userData.homeX = group.position.x
      group.userData.homeZ = group.position.z
      const profile = new Group()
      group.add(profile)
      form(0xb67447, [0, 0.52, 0.02], [0.21, 0.22, 0.48], leaf)
      const muzzle = form(0xe3ae7e, [0, 0.67, 0.41], [0.19, 0.19, 0.21])
      form(0xe1c2a1, [0, 0.59, 0.59], [0.102, 0.085, 0.16])
      const legs: Mesh[] = []
      for (const side of [-1, 1]) {
        form(0x6b6b6b, [side * 0.1, 0.87, 0.37], [0.079, 0.24, 0.078], cone)
        for (const end of [-1, 1])
          legs.push(
            form(
              0x674838,
              [side * 0.135, 0.24, end * 0.32],
              [0.045, 0.49, 0.05],
              stem,
            ),
          )
      }
      const tail = piece(
        profile,
        leaf,
        0xcd9564,
        [0.09, 0.44, -0.63],
        [0.16, 0.14, 0.41],
      )
      tail.rotation.y = -0.32
      motion.push((time) => {
        const step = time * 0.59
        const px = group.userData.homeX + Math.sin(step) * 1.06
        const pz = group.userData.homeZ + Math.sin(step * 2) * 0.42
        group.position.set(px, terrainHeight(grove, px, pz, count), pz)
        group.rotation.y = Math.atan2(
          Math.cos(step) * 1.06,
          Math.cos(step * 2) * 0.84,
        )
        tail.rotation.y = -0.32 + 0.18 * Math.sin(time * 1.46)
        muzzle.position.y = 0.65 - 0.07 * Math.sin(time * 1.2) ** 4
        legs.forEach((leg, index) => {
          leg.rotation.x = Math.sin(time * 6.2 + (index * Math.PI) / 2) * 0.39
        })
      })
      group.rotation.y = -0.98
      return
    }

    if (animal === 'Owl') {
      form(0x8f8d71, [0, 1.02, 0], [0.14, 2.08, 0.14], stem)
      form(0x6e6e6e, [0, 2.12, 0], [0.66, 0.09, 0.1], box).rotation.y = -0.6
      form(0xcfad86, [0, 2.37, 0], [0.22, 0.31, 0.21], leaf)
      const face = new Group()
      face.position.set(0, 2.63, 0)
      group.add(face)
      piece(face, leaf, 0xb7b7b7, [0, 0, 0.063], [0.24, 0.165, 0.177])
      for (const side of [-1, 1]) {
        piece(
          face,
          stone,
          0x424242,
          [side * 0.094, 0.026, 0.195],
          [0.037, 0.036, 0.03],
        )
        piece(
          face,
          cone,
          0x626262,
          [side * 0.14, 0.118, 0.02],
          [0.066, 0.16, 0.066],
        )
      }
      motion.push((time) => {
        face.rotation.y = Math.sin(time * 0.75) * 0.21
      })
      return
    }

    if (animal === 'Rabbit') {
      group.rotation.y = -0.36
      form(0x868686, [0, 0.24, 0], [0.22, 0.24, 0.32], leaf)
      form(0x9f9f9f, [0, 0.38, 0.23], [0.17, 0.165, 0.17])
      form(0xd8d8d8, [0, 0.21, -0.27], [0.1, 0.09, 0.104])
      const ears = [-1, 1].map((side) => {
        const ear = form(
          0xa5a5a5,
          [side * 0.073, 0.59, 0.21],
          [0.062, 0.17, 0.043],
        )
        form(0x3f3f3f, [side * 0.12, 0.41, 0.308], [0.032, 0.031, 0.028])
        return ear
      })
      motion.push((time) => {
        ears.forEach((ear, i) => {
          ear.rotation.z =
            (i ? -1 : 1) * (0.1 + Math.sin(time * 1.5) ** 8 * 0.17)
        })
      })
      return
    }

    if (animal === 'Heron') {
      group.position.y = -0.31
      group.rotation.y = -1.28
      for (const side of [-1, 1])
        form(
          0xa2a2a2,
          [side * 0.09, 0.29, 0],
          [0.034, 0.58, 0.033],
          stem,
        ).rotation.z = side * 0.09
      form(0xaeaeae, [0, 0.67, -0.07], [0.23, 0.21, 0.38], leaf)
      form(0x8a8a8a, [0, 0.69, -0.2], [0.23, 0.13, 0.31])
      form(0xf0d7cf, [0, 0.9, 0.2], [0.089, 0.55, 0.083], stem).rotation.x =
        0.36
      const head = new Group()
      head.position.set(0, 1.16, 0.26)
      group.add(head)
      piece(head, stone, 0xd6d6d6, [0, 0, 0.035], [0.095, 0.091, 0.15])
      piece(
        head,
        cone,
        0xa6a6a6,
        [0, -0.003, 0.25],
        [0.045, 0.34, 0.045],
      ).rotation.x = Math.PI / 2
      motion.push((time) => {
        head.rotation.x = Math.sin(time * 0.72) * 0.1
      })
      return
    }

    group.rotation.y = 0.6
    const baseX = group.position.x
    const baseZ = group.position.z
    if (animal === 'Elk') {
      group.scale.setScalar(1.51)
      for (const side of [-1, 1]) {
        form(
          0xbebebe,
          [side * 0.22, 1.78, 0.58],
          [0.036, 0.52, 0.037],
          stem,
        ).rotation.z = -side * 0.56
        form(
          0xf0d7cf,
          [side * 0.35, 1.91, 0.63],
          [0.026, 0.34, 0.028],
          stem,
        ).rotation.z = -side * 0.66
        form(
          0xf0d7cf,
          [side * 0.43, 2.02, 0.58],
          [0.025, 0.22, 0.026],
          stem,
        ).rotation.z = side * 0.39
      }
    }
    for (const side of [-1, 1]) {
      for (const length of [-1, 1]) {
        form(
          0x767676,
          [side * 0.19, 0.38, length * 0.36],
          [0.075, 0.77, 0.075],
          stem,
        ).rotation.z = -side * 0.065
        form(
          0x4b4b4b,
          [side * 0.22, 0.079, length * 0.36],
          [0.09, 0.13, 0.12],
          box,
        )
      }
      form(0x999999, [side * 0.09, 1.52, 0.51], [0.06, 0.17, 0.05]).rotation.z =
        -side * 0.47
    }
    form(0xa17554, [0, 0.9, 0], [0.29, 0.3, 0.57], leaf)
    form(0xd1ad87, [0, 0.8, 0.08], [0.24, 0.18, 0.51])
    const neck = form(0xa17554, [0, 1.14, 0.38], [0.16, 0.56, 0.15], stem)
    neck.rotation.x = 0.35
    const head = form(0xb18b67, [0, 1.43, 0.61], [0.15, 0.13, 0.23])
    head.rotation.x = 0.32
    const nose = form(0x665446, [0, 1.4, 0.81], [0.099, 0.066, 0.107])
    form(0xc4c4c4, [0, 0.94, -0.51], [0.13, 0.11, 0.17])
    motion.push((time) => {
      const stroll = time * 0.24
      const x = baseX + Math.sin(stroll) * 0.85
      const z = baseZ + Math.sin(stroll * 2) * 0.62
      group.position.set(x, terrainHeight(grove, x, z, count), z)
      group.rotation.y = 0.6 + 0.32 * Math.sin(time * 0.58)
      if (animal === 'Deer') {
        const grazing = Math.max(0, Math.sin(time * 0.62)) ** 2
        neck.rotation.x = 0.35 + grazing * 0.51
        head.position.y = 1.43 - grazing * 0.35
        nose.position.y = 1.4 - grazing * 0.47
      }
    })
  }

  return {
    root,
    place,
    animate(time: number) {
      for (const move of motion) move(time)
      waterLines.position.z = Math.sin(time * 0.31) * 0.18
    },
    highlight(points: Point[], progress: number) {
      highlight.clear()
      if (groveIndex === null) return
      const grove = groveIndex
      const halo = 0.14 + progress * 0.53
      for (const { x, z } of points) {
        for (let i = 0; i < 5; i++) {
          const angle = (i / 5) * Math.PI * 2
          piece(
            highlight,
            stone,
            0xeedbb0,
            [
              x + Math.cos(angle) * halo,
              terrainHeight(grove, x, z, shownCount) +
                0.35 +
                Math.sin(progress * Math.PI) * 0.6,
              z + Math.sin(angle) * halo,
            ],
            [0.044, 0.069, 0.044],
          )
        }
      }
    },
    clearHighlight: () => highlight.clear(),
    dispose() {
      clearTerrain()
      clearTrees()
      cone.dispose()
      landMaterial.dispose()
      waterMaterial.dispose()
      scatterMaterial.dispose()
      shadow.dispose()
      cloud.dispose()
    },
  }
}
