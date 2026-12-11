import { Group, type BufferGeometry, type Mesh } from 'three'
import { riverWidth, riverX, sitePoint, type Point } from '../forest'
import { discoveriesIn, farmGrove, type WorldAnimal } from '../world-progress'

type XYZ = [number, number, number]
export type CountryAssets = {
  box: BufferGeometry
  stone: BufferGeometry
  leaf: BufferGeometry
  stem: BufferGeometry
  cone: BufferGeometry
  piece: (
    parent: Group,
    geometry: BufferGeometry,
    tint: number,
    point: XYZ,
    size: XYZ,
  ) => Mesh
}

export function buildCountryside(
  assets: CountryAssets,
  still: Group,
  moving: Group,
  motion: ((time: number) => void)[],
  grove: number,
  count: number,
  ground: (x: number, z: number) => number,
) {
  const { box, stone, leaf, stem, cone, piece } = assets
  const reached = discoveriesIn(count, grove)
  const has = (id: string) => reached.some((site) => site.id === id)

  function house(
    point: Point,
    kind: 'wood' | 'stone' | 'barn' | 'plaster',
    orientation = 0,
  ) {
    const { x, z } = point
    const frame = new Group()
    frame.position.set(x, ground(x, z), z)
    frame.rotation.y = orientation
    still.add(frame)
    const barn = kind === 'barn'
    const w = barn ? 2.6 : kind === 'stone' ? 2.55 : 2.12
    const d = barn ? 1.85 : 1.54
    const h = barn ? 1.55 : 1.22
    const wall = {
      wood: 0xa68053,
      stone: 0xbba995,
      barn: 0x9b4e3a,
      plaster: 0xe4d6a7,
    }[kind]
    const roof = {
      wood: 0x57473b,
      stone: 0x444951,
      barn: 0x5c4038,
      plaster: 0x8d533c,
    }[kind]
    const p = (geometry: BufferGeometry, tint: number, point: XYZ, size: XYZ) =>
      piece(frame, geometry, tint, point, size)
    p(box, 0x7b7465, [0, 0.13, 0], [w + 0.1, 0.26, d + 0.09])
    p(box, wall, [0, h / 2 + 0.24, 0], [w, h, d])
    for (const side of [-1, 1]) {
      p(
        box,
        roof,
        [side * w * 0.247, h + 0.54, 0],
        [w * 0.64, 0.14, d + 0.32],
      ).rotation.z = -side * 0.46
      p(
        box,
        0x674f36,
        [side * w * 0.41, h * 0.65, -d * 0.49],
        [0.07, h * 0.94, 0.085],
      )
      for (let i = 0; i < 5; i++) {
        p(
          box,
          kind === 'stone' ? 0x978a78 : 0x825c43,
          [w * 0.5 * side, 0.35 + i * (h / 6), 0],
          [0.018, 0.022, d + 0.014],
        )
      }
      if (!barn)
        p(
          box,
          0x463d2b,
          [side * w * 0.3, h * 0.71, d * 0.504],
          [0.33, 0.38, 0.045],
        )
      p(
        box,
        barn ? 0xc09f7b : 0xe5d4a3,
        [side * w * 0.3, h * 0.71, d * 0.53],
        [0.31, 0.042, 0.045],
      )
    }
    p(
      box,
      0x5d4737,
      [0, h * 0.49, d * 0.505],
      [barn ? 1.08 : 0.37, h * 0.78, 0.07],
    )
    p(box, 0xb69b78, [0, 0.16, d * 0.7], [barn ? 1.2 : w * 0.77, 0.25, 0.64])
    p(box, 0x72634d, [0, 0.055, d * 0.93], [w * 0.59, 0.11, 0.25])
    if (!barn) {
      p(
        box,
        kind === 'stone' ? 0x8f7e70 : 0x885c48,
        [w * 0.31, h + 0.73, -d * 0.2],
        [0.31, 0.81, 0.33],
      )
      p(box, 0x4d4840, [w * 0.31, h + 1.15, -d * 0.2], [0.36, 0.09, 0.37])
      if (kind === 'wood') {
        p(
          box,
          0x866144,
          [0, h * 0.73, d * 0.78],
          [w * 0.83, 0.09, 0.69],
        ).rotation.x = 0.14
        for (const side of [-1, 1])
          p(
            box,
            0xd4bd91,
            [side * w * 0.37, h * 0.39, d * 0.96],
            [0.075, h * 0.68, 0.075],
          )
      }
      for (let i = 0; i < 7; i++) {
        const x = -w / 2 + (w * i) / 6
        p(
          leaf,
          [0xd68b7b, 0xe9c862, 0xf0ead3][i % 3],
          [x, 0.23, d * 0.93 + 0.34],
          [0.095, 0.13, 0.07],
        )
      }
    }
  }

  if (has('cottage')) house(sitePoint('cottage', grove), 'wood', 0.23)
  if (has('farmhouse')) {
    const point = sitePoint('farmhouse', grove)
    house(point, 'stone', -0.46)
    piece(
      still,
      box,
      0xb0a598,
      [point.x + 1.8, ground(point.x + 1.8, point.z) + 0.25, point.z],
      [0.22, 0.53, 1.7],
    )
  }
  if (has('orchid-glade')) {
    const center = sitePoint('orchid-glade', grove)
    for (let i = 0; i < 23; i++) {
      const angle = i * 2.39996
      const radius = 0.25 + i * 0.083
      const x = center.x + Math.cos(angle) * radius
      const z = center.z + Math.sin(angle) * radius
      const y = ground(x, z)
      const h = 0.21 + (i % 5) * 0.07
      piece(still, stem, 0x426840, [x, y + h * 0.51, z], [0.02, h, 0.02])
      piece(
        still,
        leaf,
        0x6d8958,
        [x + 0.06, y + h * 0.37, z],
        [0.12, 0.034, 0.067],
      ).rotation.z = 0.29
      for (const side of [-1, 1])
        piece(
          still,
          leaf,
          i % 3 ? 0xcf8f9f : 0xe8bebc,
          [x + side * 0.048, y + h, z],
          [0.064, 0.039, 0.047],
        ).rotation.z = side * 0.32
      piece(
        still,
        stone,
        0xe6bf83,
        [x, y + h + 0.023, z + 0.041],
        [0.031, 0.029, 0.029],
      )
    }
  }
  if (has('hill-cottage'))
    house(sitePoint('hill-cottage', grove), 'plaster', -0.6)
  if (has('stone-crossing')) {
    const { x, z } = sitePoint('stone-crossing', grove)
    const width = riverWidth(grove, z)
    for (let i = -3; i <= 3; i++)
      piece(
        still,
        stone,
        [0xaba08b, 0xc6b9a0, 0x8c897b][Math.abs(i) % 3],
        [x + i * width * 0.3, -0.24, z + Math.sin(i) * 0.13],
        [0.29, 0.14, 0.32],
      )
  }
  if (has('hamlet')) {
    const { x, z } = sitePoint('hamlet', grove)
    house({ x: x - 1.35, z: z - 2.3 }, 'stone', 0.57)
    house({ x: x - 4.16, z: z + 0.53 }, 'plaster', 0.14)
    house({ x: x - 0.75, z: z + 3.15 }, 'wood', -0.44)
  }

  if (grove === farmGrove && has('field')) {
    const center = riverX(grove, 1.5) - 6.15
    const low = center - 2.55
    const high = center + 2.55
    const from = -1.5
    const to = 5.5
    function rail(x: number, z: number, length: number, sideways: boolean) {
      const y = ground(x, z)
      piece(
        still,
        box,
        0xab9169,
        [x, y + 0.28, z],
        sideways ? [length, 0.07, 0.075] : [0.075, 0.07, length],
      )
      piece(still, box, 0x947656, [x, y + 0.51, z], [0.13, 0.61, 0.13])
    }
    for (const x of [low, high]) {
      for (let i = 0; i < 6; i++) rail(x, from + i * 1.35, 1.39, false)
    }
    for (const z of [from, to]) {
      for (let i = 0; i < 5; i++) {
        if (z === from && i === 3 && has('tractor')) continue
        rail(low + i * 1.25, z, 1.3, true)
      }
    }

    if (has('barn')) house({ x: center - 1.3, z: -3.65 }, 'barn', 0.07)
    if (has('orchard')) {
      for (let i = 0; i < 6; i++) {
        const x = low + (i % 3) * 1.45
        const z = 7.3 + Math.floor(i / 3) * 1.53
        const y = ground(x, z)
        piece(still, stem, 0x71583f, [x, y + 0.61, z], [0.12, 1.27, 0.12])
        piece(
          still,
          leaf,
          i % 2 ? 0x6c8c49 : 0xce9a9c,
          [x, y + 1.37, z],
          [0.71, 0.53, 0.61],
        )
        for (let j = 0; j < 6; j++) {
          const angle = j * 2.399
          piece(
            still,
            stone,
            i % 2 ? 0xbd4c32 : 0xf9dbce,
            [
              x + Math.sin(angle) * 0.49,
              y + 1.2 + (j % 3) * 0.13,
              z + Math.cos(angle) * 0.44,
            ],
            [0.089, 0.086, 0.086],
          )
        }
      }
    }
    if (has('tractor')) {
      for (let lane = 0; lane < 7; lane++) {
        const x = low + 0.4 + lane * 0.69
        for (let row = 0; row < 9; row++) {
          const z = from + 0.46 + row * 0.67
          const y = ground(x, z)
          piece(still, stone, 0x715039, [x, y + 0.03, z], [0.18, 0.067, 0.42])
          piece(
            still,
            cone,
            row % 2 ? 0x64783c : 0x819448,
            [x, y + 0.15, z],
            [0.11, 0.27, 0.12],
          )
        }
      }
      const tractor = new Group()
      moving.add(tractor)
      const part = (
        geometry: BufferGeometry,
        tint: number,
        point: XYZ,
        size: XYZ,
      ) => piece(tractor, geometry, tint, point, size)
      part(box, 0x566e3e, [0, 0.44, 0.09], [0.48, 0.4, 0.91])
      part(box, 0xc7ac63, [0, 0.93, -0.19], [0.53, 0.09, 0.46])
      part(box, 0x627c88, [0, 0.69, -0.19], [0.35, 0.38, 0.32])
      part(stem, 0x4a4539, [-0.12, 0.76, 0.36], [0.035, 0.39, 0.036])
      const wheels = [-1, 1].flatMap((side) =>
        [-1, 1].map((end) => {
          const radius = end < 0 ? 0.26 : 0.16
          const wheel = part(
            stem,
            0x383532,
            [side * 0.28, radius, end * 0.29],
            [radius, 0.16, radius],
          )
          wheel.rotation.z = Math.PI / 2
          part(
            stem,
            0xcdb984,
            [side * 0.37, radius, end * 0.29],
            [radius * 0.49, 0.026, radius * 0.49],
          ).rotation.z = Math.PI / 2
          return wheel
        }),
      )
      const track: Point[] = [
        { x: center + 1.3, z: -2.37 },
        { x: center + 1.55, z: -0.8 },
        { x: center + 1.55, z: 4.89 },
        { x: center + 0.58, z: 4.89 },
        { x: center + 0.58, z: -0.79 },
        { x: center - 0.45, z: -0.79 },
        { x: center - 0.45, z: 4.89 },
        { x: center - 1.52, z: 4.89 },
        { x: center - 1.52, z: -2.32 },
        { x: center + 1.3, z: -2.37 },
      ]
      const lengths = track
        .slice(1)
        .map((point, i) =>
          Math.hypot(point.x - track[i].x, point.z - track[i].z),
        )
      const loopLength = lengths.reduce((sum, length) => sum + length, 0)
      motion.push((time) => {
        const t = time % 54
        let distance = t < 2 ? 0 : Math.min(loopLength, (t - 2) * 0.87)
        let segment = 0
        while (segment < lengths.length - 1 && distance > lengths[segment])
          distance -= lengths[segment++]
        const start = track[segment]
        const finish = track[segment + 1]
        const step = distance / lengths[segment]
        const x = start.x + (finish.x - start.x) * step
        const z = start.z + (finish.z - start.z) * step
        tractor.position.set(x, ground(x, z), z)
        tractor.rotation.y = Math.atan2(finish.x - start.x, finish.z - start.z)
        wheels.forEach((wheel) => {
          wheel.rotation.y =
            Math.min(loopLength, Math.max(0, (t - 2) * 0.87)) * 4.8
        })
      })
    }
  }

  for (const discovery of reached) {
    if ('animal' in discovery)
      buildAnimal(
        discovery.animal,
        sitePoint(discovery.id, grove),
        assets,
        moving,
        motion,
        grove,
        ground,
      )
  }
}

function buildAnimal(
  name: WorldAnimal,
  point: Point,
  { box, stone, leaf, stem, cone, piece }: CountryAssets,
  parent: Group,
  motion: ((time: number) => void)[],
  grove: number,
  ground: (x: number, z: number) => number,
) {
  const { x, z } = point
  const animal = new Group()
  parent.add(animal)
  animal.position.set(x, ground(x, z), z)
  const part = (geometry: BufferGeometry, shade: number, at: XYZ, size: XYZ) =>
    piece(animal, geometry, shade, at, size)
  if (name === 'Puffins') {
    for (let i = 0; i < 3; i++) {
      const bird = new Group()
      animal.add(bird)
      const bx = x + i * 0.62
      const bz = z + Math.sin(i * 2) * 0.46
      const floor = ground(bx, bz) - ground(x, z)
      piece(
        animal,
        stone,
        0xb9b29a,
        [i * 0.62, floor + 0.085, bz - z],
        [0.39, 0.19, 0.35],
      )
      piece(bird, leaf, 0x263039, [0, 0.28, 0], [0.16, 0.24, 0.18])
      piece(bird, leaf, 0xf3eadb, [0, 0.27, 0.105], [0.123, 0.184, 0.092])
      piece(bird, stone, 0x252d31, [0, 0.48, 0.036], [0.131, 0.119, 0.128])
      piece(bird, leaf, 0xf0e9dd, [0, 0.47, 0.116], [0.104, 0.088, 0.057])
      piece(bird, stone, 0xd8834c, [0, 0.439, 0.197], [0.068, 0.064, 0.108])
      const wings = [-1, 1].map((side) =>
        piece(
          bird,
          leaf,
          0x303944,
          [side * 0.133, 0.28, -0.04],
          [0.14, 0.071, 0.16],
        ),
      )
      motion.push((time) => {
        const t = time + i * 2.2
        const hop = Math.max(0, Math.sin(t * 0.62)) ** 22
        bird.position.set(
          i * 0.62 + Math.sin(t * 0.42) * hop * 0.25,
          floor + 0.19 + hop * 0.51,
          bz - z,
        )
        bird.rotation.y = 0.63 + Math.sin(t * 0.46) * 0.32
        wings.forEach((wing, index) => {
          wing.rotation.z = (index ? 1 : -1) * hop * Math.sin(t * 16) * 0.92
        })
      })
    }
    return
  }
  if (name === 'River dolphin') {
    part(leaf, 0x687987, [0, 0, 0], [0.25, 0.25, 0.78])
    part(stone, 0x8b9ba2, [0, -0.065, 0.65], [0.14, 0.115, 0.31])
    part(cone, 0x506172, [0, 0.29, -0.1], [0.16, 0.35, 0.2]).rotation.x = -0.43
    for (const side of [-1, 1]) {
      part(
        stone,
        0x506575,
        [side * 0.21, -0.054, -0.02],
        [0.33, 0.045, 0.16],
      ).rotation.y = side * 0.45
      part(
        stone,
        0x627483,
        [side * 0.23, -0.05, -0.74],
        [0.26, 0.045, 0.19],
      ).rotation.y = -side * 0.45
    }
    motion.push((time) => {
      const t = time * 0.68
      const dive = time * 1.2 + 0.9
      const z = point.z + Math.sin(t) * 3.45
      animal.position.set(
        riverX(grove, z) + Math.sin(t * 2) * 0.68,
        -0.54 + Math.max(0, Math.sin(dive)) ** 3 * 0.64,
        z,
      )
      animal.rotation.set(
        0.33 * Math.cos(dive),
        Math.cos(t) < 0 ? Math.PI : 0,
        0.08 * Math.sin(t),
      )
    })
    return
  }
  if (name === 'Octopus') {
    part(leaf, 0x9c5a4e, [0, 0.25, 0], [0.31, 0.25, 0.32])
    const arms: Group[] = []
    for (let i = 0; i < 8; i++) {
      const arm = new Group()
      animal.add(arm)
      arm.rotation.y = (i / 8) * Math.PI * 2
      piece(arm, leaf, 0xa65a48, [0, 0.07, 0.32], [0.085, 0.07, 0.36])
      piece(
        arm,
        leaf,
        0xc08260,
        [0.11, 0.05, 0.58],
        [0.066, 0.045, 0.24],
      ).rotation.y = 0.61
      arms.push(arm)
    }
    motion.push((time) => {
      animal.position.set(
        x - 0.34 + Math.sin(time * 0.42) * 0.55,
        -0.22,
        z + Math.cos(time * 0.42) * 0.57,
      )
      arms.forEach((arm, i) => {
        arm.rotation.x = 0.11 + 0.21 * Math.sin(time * 3 + i)
      })
    })
    return
  }

  if (
    name === 'Eagle' ||
    name === 'Kingfisher' ||
    name === 'Sparrows' ||
    name === 'Hens'
  ) {
    const winged = name !== 'Hens'
    const flyers = name === 'Sparrows' || name === 'Hens' ? 3 : 1
    const width = name === 'Eagle' ? 0.68 : name === 'Kingfisher' ? 0.25 : 0.16
    const hue =
      name === 'Eagle'
        ? 0x514431
        : name === 'Kingfisher'
          ? 0x317b86
          : name === 'Hens'
            ? 0xc5ac7f
            : 0x886448
    const floor = ground(x, z)
    if (name === 'Kingfisher' || name === 'Sparrows') {
      part(stem, 0x82694d, [0, 0.42, 0], [0.046, 0.82, 0.048]).rotation.z = 0.23
      part(box, 0x816549, [0.08, 0.76, 0], [0.43, 0.07, 0.1])
    }
    for (let i = 0; i < flyers; i++) {
      const bird = new Group()
      animal.add(bird)
      piece(
        bird,
        leaf,
        hue,
        [0, 0, 0],
        [width * 0.48, width * 0.45, width * 0.79],
      )
      piece(
        bird,
        stone,
        name === 'Eagle' ? 0xe3d6ae : hue,
        [0, width * 0.38, width * 0.48],
        [width * 0.37, width * 0.37, width * 0.37],
      )
      piece(
        bird,
        cone,
        name === 'Kingfisher' ? 0x414648 : 0xddad55,
        [0, width * 0.29, width * 0.84],
        [width * 0.13, width * 0.38, width * 0.14],
      ).rotation.x = Math.PI / 2
      const wings = [-1, 1].map((side) => {
        const hinge = new Group()
        bird.add(hinge)
        piece(
          hinge,
          stone,
          hue,
          [side * width * 0.62, 0, 0.02],
          [width * 0.93, width * 0.055, width * 0.47],
        ).rotation.y = side * -0.4
        return hinge
      })
      motion.push((time) => {
        const t = time + i * 1.72
        if (name === 'Eagle') {
          const orbit = t * 0.47
          bird.position.set(
            Math.sin(orbit) * 4.2,
            7.55 + Math.sin(orbit * 2) * 0.43,
            Math.cos(orbit) * 3.6,
          )
          bird.rotation.set(0, -orbit + Math.PI / 2, 0.14)
        } else if (name === 'Kingfisher') {
          const dive = Math.max(0, Math.sin(t * 0.38)) ** 22
          bird.position.set(
            -dive * -1.62,
            0.9 - dive * (floor + 0.88),
            dive * 0.31,
          )
          bird.rotation.set(dive * 0.74, 0.88, 0)
        } else {
          const hop = Math.max(0, Math.sin(t * 5.8)) ** 4
          const px = Math.sin(t * 0.52) * (winged ? 0.8 : 1.55)
          const pz = Math.sin(t * 0.63) * 0.74 + i * 0.29
          bird.position.set(
            px,
            (winged && i === 0 ? 0.76 : ground(x + px, z + pz) - floor) +
              0.13 +
              hop * 0.19,
            pz,
          )
          bird.rotation.set(!winged ? hop * 0.24 : 0, t * 0.58, 0)
        }
        wings.forEach((wing, side) => {
          wing.rotation.z = winged
            ? (side ? -1 : 1) *
              Math.sin(time * (name === 'Eagle' ? 3.2 : 12) + side) *
              (name === 'Eagle' ? 0.2 : 0.63)
            : (side ? -1 : 1) * 1.22
        })
      })
    }
    return
  }

  const cat = name === 'Cat'
  const canine = name === 'Dog'
  const sheep = name === 'Sheep'
  const cow = name === 'Cows'
  const lion = name === 'Lions'
  const groupCount = lion || cow || sheep ? 2 : 1
  for (let i = 0; i < groupCount; i++) {
    const body = new Group()
    animal.add(body)
    const size = cat ? 0.64 : canine ? 0.77 : cow ? 1.52 : lion ? 1.39 : 1.03
    body.scale.setScalar(size)
    const color = cat
      ? 0xbd935f
      : canine
        ? 0xa47952
        : cow
          ? 0xe8d9b8
          : lion
            ? 0xc89a55
            : 0xd3c8a6
    const b = (geometry: BufferGeometry, tint: number, at: XYZ, size: XYZ) =>
      piece(body, geometry, tint, at, size)
    b(leaf, color, [0, 0.49, 0], [0.25, 0.25, 0.5])
    if (cow) b(leaf, 0x77614c, [0.21, 0.49, -0.09], [0.085, 0.19, 0.23])
    const neck = new Group()
    neck.position.set(0, 0.62, 0.35)
    body.add(neck)
    if (lion && i === 0)
      piece(neck, leaf, 0x895f38, [0, 0.045, 0], [0.3, 0.32, 0.25])
    piece(
      neck,
      stone,
      sheep ? 0x5c5142 : color,
      [0, 0.09, 0.17],
      [0.16, 0.17, 0.21],
    )
    piece(
      neck,
      stone,
      lion ? 0xe0b881 : 0x7c6150,
      [0, 0.015, 0.32],
      [0.115, 0.098, 0.12],
    )
    for (const side of [-1, 1]) {
      const ear = piece(
        neck,
        cat || canine ? cone : stone,
        color,
        [side * 0.12, 0.23, 0.13],
        [0.072, 0.12, 0.067],
      )
      ear.rotation.z = -side * 0.35
    }
    const tail = b(
      stem,
      lion ? 0x9d7546 : color,
      [0, 0.56, -0.54],
      [0.035, cat || lion ? 0.55 : 0.32, 0.039],
    )
    tail.rotation.x = -0.83
    const legs = [-1, 1].flatMap((side) =>
      [-1, 1].map((end) => {
        const joint = new Group()
        body.add(joint)
        joint.position.set(side * 0.155, 0.38, end * 0.28)
        piece(
          joint,
          stem,
          sheep ? 0x71634b : color,
          [0, -0.156, 0],
          [0.064, 0.34, 0.068],
        )
        return joint
      }),
    )
    const baseY = ground(x, z)
    motion.push((time) => {
      const t = (time + i * 2.4) % 29
      const roaming = Math.max(0, Math.min(1, (t - 4) / 3, (28 - t) / 3))
      const path = t * (lion && t > 17 && t < 22 ? 0.53 : 0.28)
      const pace = lion && t > 17 && t < 22 ? 2.3 : 1
      const px = Math.sin(path) * (lion ? 2.7 : 1.48) * roaming + i * 0.87
      const pz = Math.cos(path) * (lion ? 2.2 : 1.0) * roaming + i * 0.58
      const rests = (lion || canine || cat) && t < 4
      body.position.set(
        px,
        ground(x + px, z + pz) -
          baseY -
          (rests ? 0.17 : 0) +
          (cat && rests ? 0.16 : 0),
        pz,
      )
      body.rotation.y = path + 0.45
      neck.rotation.x =
        sheep || cow
          ? 0.54 + 0.24 * Math.sin(t * 1.1)
          : 0.12 * Math.sin(t * 1.7)
      tail.rotation.z = Math.sin(t * 2.3) * 0.28
      legs.forEach((leg, j) => {
        leg.rotation.x = rests
          ? j % 2
            ? -0.53
            : 0.53
          : Math.sin(t * 6 * pace + (j * Math.PI) / 2) * 0.42 * roaming
      })
    })
  }
}
