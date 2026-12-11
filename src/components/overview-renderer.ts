import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
} from 'three'
import { scatter } from '../forest'
import {
  overviewBank,
  overviewExtent,
  overviewHeight,
  overviewRegion,
  overviewRiver,
  overviewRiverWidth,
  overviewTrees,
} from '../landscape'

type XYZ = [number, number, number]

function facets() {
  const vertices: number[] = []
  const colors: number[] = []
  const brush = new Color()
  return {
    tri(a: XYZ, b: XYZ, c: XYZ, value: number, tone = 1) {
      vertices.push(...a, ...b, ...c)
      brush.setHex(value).multiplyScalar(tone)
      for (let i = 0; i < 3; i++) colors.push(brush.r, brush.g, brush.b)
    },
    geometry() {
      const geo = new BufferGeometry()
      geo.setAttribute('position', new Float32BufferAttribute(vertices, 3))
      geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
      geo.computeVertexNormals()
      return geo
    },
  }
}

export function makeOverviewArt() {
  const root = new Group()
  const canopy = new IcosahedronGeometry(1, 0)
  const needle = new ConeGeometry(1, 1, 5)
  const timber = new BoxGeometry(1, 1, 1)
  const basin = new MeshBasicMaterial({ color: 0x6895a0 })
  const surface = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 1,
    side: 2,
  })
  const silver = new MeshBasicMaterial({ vertexColors: true, side: 2 })
  const trees = new MeshStandardMaterial({ flatShading: true, roughness: 1 })
  const mist = new MeshBasicMaterial({
    color: 0xf4f4f4,
    opacity: 0.09,
    transparent: true,
    depthWrite: false,
  })
  const terrain: BufferGeometry[] = []
  const populations: InstancedMesh[] = []

  function clear() {
    for (const geo of terrain.splice(0)) geo.dispose()
    for (const mesh of populations.splice(0)) mesh.dispose()
    root.clear()
  }

  function place(count: number) {
    clear()
    const extent = overviewExtent(count)
    // The near mouth of the river reaches the sea on the same regional map.
    const sea = new Mesh(timber, basin)
    sea.position.set(0, -1.73, Math.min(12, extent * 0.1))
    sea.scale.set(
      Math.max(145, extent * 1.6),
      0.1,
      Math.min(90, extent * 0.65 + 12),
    )
    root.add(sea)
    const steps = Math.min(325, Math.ceil(extent * 1.45))
    const land = facets()
    const water = facets()
    const paths = facets()
    const y = (x: number, distance: number) =>
      overviewHeight(x, distance, count)
    const row = (distance: number): XYZ[] => {
      const river = overviewRiver(distance)
      const width = overviewRiverWidth(distance) + 0.04
      const banks: [number, number][] = [
        [overviewBank(distance, -1), river - width],
        [river + width, overviewBank(distance, 1)],
      ]
      return banks.flatMap(([from, to]) =>
        Array.from({ length: 12 }, (_, column) => {
          const x = from + ((to - from) * column) / 11
          return [x, y(x, distance), -distance] as XYZ
        }),
      )
    }
    function cliff(a: XYZ, b: XYZ) {
      const floor = ([x, , z]: XYZ): XYZ => [x, -2.5, z]
      land.tri(a, b, floor(a), 0x657452)
      land.tri(floor(a), b, floor(b), 0x626247)
    }
    let near = row(0)
    for (let c = 0; c < near.length - 1; c++) cliff(near[c], near[c + 1])
    for (let step = 0; step < steps; step++) {
      const a = (step / steps) * extent
      const b = ((step + 1) / steps) * extent
      const far = row(b)
      const habitat = overviewRegion(a, count).at
      for (let column = 0; column < near.length - 1; column++) {
        if (column === 11) continue
        const height = near[column][1]
        const tone =
          height > 4.8
            ? 0x84916f
            : height < 0.7
              ? 0x9da673
              : habitat >= 5000
                ? 0xa5a063
                : habitat >= 2500
                  ? 0x769165
                  : 0x78945f
        const grain = 0.92 + scatter(step * 43 + column * 123) * 0.16
        land.tri(near[column], near[column + 1], far[column], tone, grain)
        land.tri(
          far[column],
          near[column + 1],
          far[column + 1],
          tone,
          1.96 - grain,
        )
      }
      cliff(far[0], near[0])
      cliff(near.at(-1)!, far.at(-1)!)
      if (step === steps - 1)
        for (let c = 0; c < far.length - 1; c++) cliff(far[c + 1], far[c])
      const wet = (distance: number, side: number): XYZ => [
        overviewRiver(distance) + (overviewRiverWidth(distance) + 0.05) * side,
        -0.23,
        -distance,
      ]
      for (let part = 0; part < 4; part++) {
        const left = wet(a, part / 2 - 1)
        const right = wet(a, (part + 1) / 2 - 1)
        const next = wet(b, part / 2 - 1)
        const nextRight = wet(b, (part + 1) / 2 - 1)
        const tint = [0x80b0ae, 0x6294a6, 0x73a2ad, 0x9dc1b8][part]
        water.tri(
          left,
          right,
          next,
          tint,
          0.92 + 0.15 * scatter(step + part * 4),
        )
        water.tri(next, right, nextRight, tint)
      }
      const track = (distance: number, flank: number): XYZ => {
        const x =
          overviewRiver(distance) -
          (overviewRiverWidth(distance) + 5.2 + 1.35 * Math.sin(distance / 7)) +
          flank * 0.29
        return [x, y(x, distance) + 0.16, -distance]
      }
      paths.tri(track(a, -1), track(a, 1), track(b, -1), 0xbcad84)
      paths.tri(track(b, -1), track(a, 1), track(b, 1), 0xbcad84)
      near = far
    }
    for (const [mesh, material] of [
      [land, surface],
      [water, silver],
      [paths, surface],
    ] as const) {
      const geometry = mesh.geometry()
      terrain.push(geometry)
      root.add(new Mesh(geometry, material))
    }
    const plants = overviewTrees(count)
    const conifer = (species: string) =>
      species === 'Pine' || species === 'Fir' || species === 'Cedar'
    const pyramids = plants.filter((tree) => conifer(tree.species))
    const crowns = plants.filter((tree) => !conifer(tree.species))
    const transforms = new Object3D()
    const color = new Color()
    for (const [geometry, grove] of [
      [canopy, crowns],
      [needle, pyramids],
    ] as const) {
      const mesh = new InstancedMesh(geometry, trees, grove.length)
      grove.forEach(({ x, distance, size, slot, species }, index) => {
        const pine = conifer(species)
        const spread = size * (species === 'Willow' ? 1.04 : pine ? 0.78 : 0.91)
        const height = size * (pine ? 3.15 : species === 'Birch' ? 1.34 : 0.95)
        transforms.position.set(
          x,
          y(x, distance) + height * (pine ? 0.55 : 0.84),
          -distance,
        )
        transforms.rotation.set(0, slot * 2.13, ((slot % 3) - 1) * 0.08)
        transforms.scale.set(spread, height, spread * 0.82)
        transforms.updateMatrix()
        mesh.setMatrixAt(index, transforms.matrix)
        const tint =
          species === 'Birch' || species === 'Alder' ? 0xac9e55 : 0x486f4e
        mesh.setColorAt(
          index,
          color
            .setHex(tint)
            .multiplyScalar(
              0.86 + scatter(slot * 47 + Math.floor(distance)) * 0.32,
            ),
        )
      })
      populations.push(mesh)
      root.add(mesh)
    }

    const outcrops = new InstancedMesh(
      canopy,
      trees,
      Math.min(148, Math.ceil(extent)),
    )
    for (let i = 0; i < outcrops.count; i++) {
      const distance = 2 + scatter(i * 129 + 56) * (extent - 3)
      const side = i % 3 ? 1 : -1
      const fraction = 0.62 + 0.32 * scatter(i * 713 + 20)
      const x =
        overviewRiver(distance) +
        (overviewBank(distance, side) - overviewRiver(distance)) * fraction
      const size = 0.29 + 1.1 * scatter(i * 57 + 26)
      transforms.position.set(x, y(x, distance) + 0.13, -distance)
      transforms.scale.set(size * 1.45, size * 0.36, size)
      transforms.rotation.set(0, i * 2.4, 0.07)
      transforms.updateMatrix()
      outcrops.setMatrixAt(i, transforms.matrix)
      outcrops.setColorAt(i, color.setHex(i % 6 ? 0x8d9174 : 0xc6b896))
    }
    populations.push(outcrops)
    root.add(outcrops)

    // At this scale the bed remains a small landmark beside the main trail.
    const trailhead = new Mesh(timber, trees)
    const startX = overviewRiver(1.35) - 6.75
    trailhead.position.set(startX, y(startX, 1.35) + 0.44, -1.35)
    trailhead.scale.set(2.48, 0.8, 1.43)
    root.add(trailhead)

    for (let i = 0; i < Math.min(27, Math.ceil(extent / 7)); i++) {
      const distance = Math.min(extent - 0.5, i * 7.75 + 4)
      const x =
        overviewRiver(distance) +
        (i % 2 ? -1 : 1) * (5.25 + scatter(i * 173) * 7)
      const cloud = new Mesh(canopy, mist)
      cloud.position.set(
        x,
        y(x, distance) + 2.7 + scatter(i * 56) * 4,
        -distance,
      )
      cloud.scale.set(2.9 + scatter(i * 51) * 4, 0.48, 1.9)
      root.add(cloud)
    }
  }

  return {
    root,
    place,
    dispose() {
      clear()
      for (const geometry of [canopy, needle, timber]) geometry.dispose()
      for (const material of [surface, silver, trees, mist, basin])
        material.dispose()
    },
  }
}
