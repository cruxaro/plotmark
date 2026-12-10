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
  forestWildlife,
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

export function terrainHeight(grove: number, x: number, z: number) {
  const shore = Math.abs(x - riverX(grove, z)) - riverWidth(grove, z)
  const phase = (grove % 29) * 1.65
  const variant = grove % 3
  const hillside =
    (variant === 2 ? 0.28 : 0.56) + 0.25 * Math.sin(x * 0.34 + z * 0.18 + phase)
  const ridge =
    [2.55, 3.4, 0.87][variant] *
    Math.exp(-((x + 13.9) ** 2 / 18 + (z + 7 + 3 * Math.sin(phase)) ** 2 / 65))
  const bluff =
    [1.38, 2.65, 1.01][variant] *
    Math.exp(-((x - 11.8) ** 2 / 22 + (z + 10 - 4 * Math.sin(phase)) ** 2 / 39))
  const bank =
    -0.32 + Math.min(1, Math.max(0, shore / 2.6)) * (hillside + ridge + bluff)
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
    0.41 * Math.sin(z * 0.91 + side + (grove % 11))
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

function makeLandscape(grove: number) {
  const land = makeFacets()
  const river = makeFacets()
  const trail = makeFacets()
  const contour = grove % 3
  const depth = 44
  const height = (x: number, z: number) => terrainHeight(grove, x, z)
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
  const grass = [0x526747, 0x61734c, 0x4d6b5a][contour]
  const ridge = [0x687a52, 0x7c7955, 0x657b60][contour]
  const shore = [0x767750, 0x81805b, 0x6c7657][contour]
  const bankTints = [0x494833, 0x484d3b, 0x575039, 0x53513c]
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
    const tints = [0x5c8981, 0x497e7e, 0x43767b, 0x4c807d, 0x638b80]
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
    const colors = [0xa08d5f, 0xa69464, 0xa59161, 0x9c8c60]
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
  if (tree.species === 'Pine') {
    add('stem', 0x5e4c35, [0, 1.5, 0], [0.16, 3, 0.16])
    for (let r = 0; r < 4; r++) {
      const width = 1.29 - r * 0.23
      add(
        'cone',
        [0x345843, 0x426949, 0x517753, 0x64875b][r],
        [0.06 * r, 1.62 + r * 0.69, 0],
        [width, 1.73 - r * 0.12, width * 0.94],
        0.03,
        turn + r * 0.56,
      )
    }
    return
  }
  const willow = tree.species === 'Willow'
  const birch = tree.species === 'Birch'
  const bark = willow ? 0x756345 : birch ? 0xc5bdaa : 0x715940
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
        0x574e43,
        [Math.cos(angle) * 0.085, 0.47 + r * 0.29, Math.sin(angle) * 0.085],
        [0.11, 0.037, 0.06],
        0.18,
        -angle,
      )
    }
  }
  const tints = willow
    ? [0x6a8050, 0x809153, 0x8e9b60, 0x526e45]
    : birch
      ? [0x7c985b, 0x90a868, 0xa6b779, 0x668852]
      : [0x536f47, 0x6c884b, 0x839954, 0x435f3f]
  for (let r = 0; r < (willow ? 7 : 5); r++) {
    const angle = turn + r * 2.399
    const radius = willow ? 1.08 : birch ? 0.64 : 0.89
    const x = Math.cos(angle) * radius + (willow ? 0.24 : 0)
    const z = Math.sin(angle) * radius
    const y = 2.35 + (birch ? (r % 3) * 0.43 : (r % 3) * 0.21)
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
    [willow ? 0.2 : 0, birch ? 3.59 : 3.34, 0],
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
    color: 0x303922,
    opacity: 0.17,
    transparent: true,
    depthWrite: false,
  })
  const cloud = new MeshBasicMaterial({
    color: 0xd1d6b9,
    opacity: 0.43,
    transparent: true,
    depthWrite: false,
  })
  let terrain: Mesh[] = []
  let batches: InstancedMesh[] = []
  let staticBatches: InstancedMesh[] = []
  const still = new Group()
  const population = new Group()
  const atmosphere = new Group()
  const waterLines = new Group()
  const highlight = new Group()
  root.add(still, population, atmosphere, waterLines, highlight)
  const motion: ((time: number) => void)[] = []
  let groveIndex: number | null = null

  function bake(group: Group) {
    const parts = new Map<string, Mesh[]>()
    for (const item of group.children as Mesh[]) {
      const material = item.material as Material
      const key = item.geometry.uuid + material.uuid
      const list = parts.get(key) ?? []
      list.push(item)
      parts.set(key, list)
    }
    group.clear()
    for (const list of parts.values()) {
      const { geometry, material } = list[0]
      const mesh = new InstancedMesh(geometry, material, list.length)
      list.forEach((item, index) => {
        item.updateMatrix()
        mesh.setMatrixAt(index, item.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      staticBatches.push(mesh)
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
    highlight.clear()
    motion.length = 0
  }

  function place(grove: number, count: number) {
    clearTrees()
    if (grove !== groveIndex) {
      clearTerrain()
      groveIndex = grove
      terrain = makeLandscape(grove).map((geometry, index) => {
        const mesh = new Mesh(
          geometry,
          index === 1 ? waterMaterial : landMaterial,
        )
        root.add(mesh)
        return mesh
      })
      details(grove)
      bake(still)
      bake(waterLines)
    }
    const instanceParts = new Map<
      string,
      { tint: number; object: Object3D }[]
    >()
    const trees = groveTrees(count, grove)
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
      const ground = terrainHeight(grove, tree.x, tree.z)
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
    if (grove === 0) {
      for (const animal of forestWildlife(count)) addAnimal(animal)
    }
  }

  function details(grove: number) {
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
          ? [0x767c68, 0x89907b, 0x636d5c][i % 3]
          : [0x748754, 0x7e8c50, 0x617941][i % 3],
        [x, terrainHeight(grove, x, z) + size * 0.21, z],
        rock
          ? [size, size * 0.54, size * 0.73]
          : [size * 0.45, size * 1.62, size * 0.37],
      ).rotation.set(0, i * 0.71, rock ? 0.1 : 0.28)
    }

    const reeds = grove % 3 === 2 ? 39 : 21
    for (let i = 0; i < reeds; i++) {
      const z = -14 + i * (27 / (reeds - 1)) + scatter(i * 18) * 0.47
      const side = i % 4 === 0 ? -1 : 1
      const x = riverX(grove, z) + side * (riverWidth(grove, z) + 0.3)
      const y = terrainHeight(grove, x, z)
      for (let blade = -1; blade <= 1; blade++) {
        const h = 0.32 + scatter(i * 37 + blade) * 0.43
        piece(
          still,
          cone,
          blade ? 0x758649 : 0x9b9c5d,
          [x + blade * 0.135, y + h * 0.45, z + blade * 0.14],
          [0.052, h, 0.055],
        ).rotation.z = blade * -0.32
        if (blade === 0 && i % 3 === 0)
          piece(
            still,
            leaf,
            0x94764b,
            [x, y + h * 0.9, z],
            [0.055, 0.107, 0.053],
          )
      }
    }

    for (let i = 0; i < 28; i++) {
      const z = -15.8 + scatter(i * 431 + 41) * 29.7
      const x =
        riverX(grove, z) +
        (scatter(i * 125 + 7) - 0.5) * riverWidth(grove, z) * 1.55
      const tint = i % 4 ? 0x75a6a0 : 0x9ab6a5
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
        const y = terrainHeight(grove, x, z)
        const h = 0.13 + scatter(i * 731) * 0.26
        piece(
          still,
          stem,
          0x607c45,
          [x, y + h * 0.5, z],
          [0.023, h, 0.023],
        ).rotation.z = 0.22
        piece(
          still,
          leaf,
          [0xd2ad70, 0xd5c59a, 0xaf885b][i % 3],
          [x - h * 0.095, y + h, z],
          [0.092, 0.053, 0.09],
        )
      }
      const x = clearing.x - 2.57
      const z = clearing.z + 1.7
      const y = terrainHeight(grove, x, z)
      piece(
        still,
        box,
        0x79664e,
        [x, y + 0.45, z],
        [0.11, 0.9, 0.12],
      ).rotation.z = 0.05
      piece(
        still,
        box,
        0xb29a71,
        [x + 0.02, y + 0.78, z],
        [0.68, 0.24, 0.09],
      ).rotation.z = 0.05
    }
  }

  function addAnimal(animal: ReturnType<typeof forestWildlife>[number]) {
    const { x, z } = wildlifePoint(animal)
    const group = new Group()
    group.position.set(x, terrainHeight(0, x, z), z)
    population.add(group)
    const form = (tint: number, at: XYZ, size: XYZ, geometry = stone) =>
      piece(group, geometry, tint, at, size)

    if (animal === 'Swallow' || animal === 'Butterflies') {
      const bird = animal === 'Swallow'
      const flocks = bird ? 1 : 3
      for (let i = 0; i < flocks; i++) {
        const wings = new Group()
        const step = i * 2.1
        group.add(wings)
        const tone = bird ? 0x343f37 : [0xe4bc71, 0xe0cc94, 0xc98854][i]
        const span = bird ? 0.45 : 0.15
        const elevation = bird ? 4.35 : 0.52
        piece(
          wings,
          stone,
          bird ? 0x566b5f : 0x705b3e,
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

    if (animal === 'Rabbit') {
      group.rotation.y = -0.36
      form(0x98836a, [0, 0.24, 0], [0.22, 0.24, 0.32], leaf)
      form(0xb09d80, [0, 0.38, 0.23], [0.17, 0.165, 0.17])
      form(0xe2d8bd, [0, 0.21, -0.27], [0.1, 0.09, 0.104])
      const ears = [-1, 1].map((side) => {
        const ear = form(
          0xb7a386,
          [side * 0.073, 0.59, 0.21],
          [0.062, 0.17, 0.043],
        )
        form(0x483e35, [side * 0.12, 0.41, 0.308], [0.032, 0.031, 0.028])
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
          0xb1a182,
          [side * 0.09, 0.29, 0],
          [0.034, 0.58, 0.033],
          stem,
        ).rotation.z = side * 0.09
      form(0xa5b2a7, [0, 0.67, -0.07], [0.23, 0.21, 0.38], leaf)
      form(0x788f89, [0, 0.69, -0.2], [0.23, 0.13, 0.31])
      form(0xbfc8b6, [0, 0.9, 0.2], [0.089, 0.55, 0.083], stem).rotation.x =
        0.36
      const head = new Group()
      head.position.set(0, 1.16, 0.26)
      group.add(head)
      piece(head, stone, 0xd7d8c4, [0, 0, 0.035], [0.095, 0.091, 0.15])
      piece(
        head,
        cone,
        0xc3a368,
        [0, -0.003, 0.25],
        [0.045, 0.34, 0.045],
      ).rotation.x = Math.PI / 2
      motion.push((time) => {
        head.rotation.x = Math.sin(time * 0.72) * 0.1
      })
      return
    }

    group.rotation.y = 0.6
    for (const side of [-1, 1]) {
      for (const length of [-1, 1]) {
        form(
          0x927251,
          [side * 0.19, 0.38, length * 0.36],
          [0.075, 0.77, 0.075],
          stem,
        ).rotation.z = -side * 0.065
        form(
          0x584934,
          [side * 0.22, 0.079, length * 0.36],
          [0.09, 0.13, 0.12],
          box,
        )
      }
      form(0xbd9365, [side * 0.09, 1.52, 0.51], [0.06, 0.17, 0.05]).rotation.z =
        -side * 0.47
    }
    form(0xa17b54, [0, 0.9, 0], [0.29, 0.3, 0.57], leaf)
    form(0xc2a27a, [0, 0.8, 0.08], [0.24, 0.18, 0.51])
    form(0xa17b54, [0, 1.14, 0.38], [0.16, 0.56, 0.15], stem).rotation.x = 0.35
    form(0xc19364, [0, 1.43, 0.61], [0.15, 0.13, 0.23]).rotation.x = 0.32
    form(0x5f5240, [0, 1.4, 0.81], [0.099, 0.066, 0.107])
    form(0xd8c29e, [0, 0.94, -0.51], [0.13, 0.11, 0.17])
    motion.push((time) => {
      group.rotation.y = 0.6 + 0.13 * Math.sin(time * 0.58)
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
            0xa4c0a0,
            [
              x + Math.cos(angle) * halo,
              terrainHeight(grove, x, z) +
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
