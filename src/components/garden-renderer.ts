import {
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  GROWTH_PER_BED,
  planting,
  PLANTS_PER_BED,
  type Stage,
  type Variety,
  type WateringRange,
} from '../garden'
import {
  clearing,
  forestCount,
  groveTrees,
  groveWildlife,
  TREES_PER_GROVE,
  wildlifePoint,
  type Point,
} from '../forest'
import { makeForestArt, terrainHeight } from './forest-renderer'
import { makeOverviewArt } from './overview-renderer'
import { overviewExtent } from '../landscape'
import { groveRegion } from '../regions'

const palette: Record<Variety, [number, number, number]> = {
  Basil: [0x616161, 0x8e8e8e, 0xb8b8b8],
  Calendula: [0x646464, 0x8f8f8f, 0xb9b9b9],
  Oats: [0x717171, 0x999999, 0xbababa],
  Nasturtium: [0x606060, 0x898989, 0x898989],
  Fern: [0x616161, 0x888888, 0xafafaf],
  Chamomile: [0x6e6e6e, 0x9b9b9b, 0xf3f3f3],
}
const bedMoss = [0x8f8f8f, 0x858585, 0x979797, 0x8c8c8c]

export type ForestView = {
  grove: number
  overview?: boolean
  count: number
  close: boolean
  focus: Point | null
}

export type CameraAction = 'left' | 'right' | 'closer' | 'farther' | 'reset'

export function mountGardenScene(
  host: HTMLDivElement,
  onContextLost: () => void,
) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  host.append(canvas)

  const scene = new Scene()
  scene.background = new Color(0x2b2b2b)
  scene.add(new HemisphereLight(0xfbfbfb, 0x8f8f8f, 2))
  const sun = new DirectionalLight(0xefefef, 2.1)
  sun.position.set(-4, 8, 3)
  scene.add(sun)

  const camera = new OrthographicCamera(-4, 4, 3, -3, 0.1, 700)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.minPolarAngle = Math.PI * 0.22
  controls.maxPolarAngle = Math.PI * 0.39
  controls.minZoom = 0.85
  controls.maxZoom = 1.6

  const box = new BoxGeometry()
  const stone = new IcosahedronGeometry(1, 0)
  const leaf = new IcosahedronGeometry(1, 1)
  const stem = new CylinderGeometry(0.72, 1, 1, 6)
  const circle = new CircleGeometry(1, 24)
  const materials = new Map<number, Material>()
  const shadow = new MeshBasicMaterial({
    color: 0x414141,
    opacity: 0.105,
    transparent: true,
    depthWrite: false,
  })
  const waterMaterial = new MeshBasicMaterial({
    color: 0x9e9e9e,
    transparent: true,
    depthWrite: false,
  })

  function surface(color: number) {
    const cached = materials.get(color)
    if (cached) return cached
    const material = new MeshStandardMaterial({
      color,
      roughness: 1,
      flatShading: true,
    })
    materials.set(color, material)
    return material
  }

  function piece(
    parent: Group,
    geometry: BufferGeometry,
    color: number | Material,
    position: [number, number, number],
    size: [number, number, number],
  ) {
    const mesh = new Mesh(
      geometry,
      typeof color === 'number' ? surface(color) : color,
    )
    mesh.position.set(...position)
    mesh.scale.set(...size)
    parent.add(mesh)
    return mesh
  }

  const overview = makeOverviewArt()
  overview.root.visible = false
  const forest = makeForestArt({ box, stone, leaf, stem, circle, piece })
  forest.root.visible = false
  const bed = new Group()
  const plants = new Group()
  const water = new Group()
  const planter = new Group()
  planter.add(bed, plants, water)
  scene.add(forest.root, overview.root, planter)

  // The three layers read as timber, sod, and soil from every camera angle.
  for (let layer = 0; layer < 3; layer++) {
    const elevation = -0.64 + layer * 0.1
    piece(
      bed,
      box,
      shadow,
      [-0.13, elevation, -0.13],
      [5.27 + layer * 0.16, 0.01, 4.04 + layer * 0.16],
    )
  }
  piece(bed, box, 0x656565, [0, -0.44, 0], [5.15, 0.29, 3.82])
  piece(bed, box, 0x909090, [0, -0.29, 0], [5.22, 0.13, 3.89])
  const sod = piece(bed, box, bedMoss[0], [0, -0.19, 0], [5.13, 0.12, 3.8])
  piece(bed, box, 0x505050, [0, -0.12, 0], [4.52, 0.18, 3.24])

  for (const side of [-1, 1]) {
    piece(bed, box, 0x939393, [0, -0.015, side * 1.66], [4.83, 0.26, 0.21])
    piece(bed, box, 0xa0a0a0, [side * 2.31, -0.015, 0], [0.21, 0.26, 3.15])
    for (const end of [-1, 1]) {
      piece(
        bed,
        box,
        0xb1b1b1,
        [side * 2.33, 0.018, end * 1.68],
        [0.28, 0.32, 0.28],
      )
    }
    for (let row = 0; row < 6; row++) {
      piece(
        bed,
        box,
        row % 2 ? 0x707070 : 0x666666,
        [-1.97 + row * 0.72, -0.018, side * (0.96 + (row % 3) * 0.14)],
        [0.46, 0.022, 0.028],
      ).rotation.y = side * 0.09
    }
  }

  for (let index = 0; index < 13; index++) {
    const right = index % 2 === 0
    const x = (right ? 1 : -1) * (1.75 + (index % 4) * 0.14)
    const z = -1.38 + ((index * 11) % 25) * 0.113
    const tint = [0x828282, 0x9e9e9e, 0x8b8b8b][index % 3]
    piece(
      bed,
      stone,
      tint,
      [x, 0.013, z],
      [0.055 + (index % 3) * 0.022, 0.039, 0.058],
    )
  }

  for (const [x, z] of [
    [-2.47, -1.81],
    [2.49, 1.76],
    [-2.49, 1.48],
    [1.98, -1.83],
  ]) {
    for (let blade = -1; blade <= 1; blade++) {
      piece(
        bed,
        leaf,
        blade === 0 ? 0x858585 : 0x999999,
        [x + blade * 0.047, -0.11 + (1 - Math.abs(blade)) * 0.02, z],
        [0.022, 0.075, 0.026],
      ).rotation.z = blade * -0.43
    }
  }

  const spots = [
    [-1.38, -0.75],
    [0, -0.75],
    [1.38, -0.75],
    [-1.38, 0.62],
    [0, 0.62],
    [1.38, 0.62],
  ]

  function plant(
    variety: Variety,
    stage: Exclude<Stage, 0>,
    x: number,
    z: number,
    rotation: number,
  ) {
    const [green, light, accent] = palette[variety]
    const plantGroup = new Group()
    plantGroup.position.set(x, 0.005, z)
    plantGroup.rotation.y = rotation
    plants.add(plantGroup)
    const height =
      [0.46, 0.72, 1.07][stage - 1] * (variety === 'Oats' ? 1.25 : 1)
    const spread = [0.2, 0.24, 0.28][stage - 1]
    const flower = ['Calendula', 'Nasturtium', 'Chamomile'].includes(variety)
    piece(
      plantGroup,
      circle,
      shadow,
      [0.13, -0.014, 0.07],
      [spread * 1.9, spread * 1.22, 1],
    ).rotation.x = -Math.PI / 2
    piece(
      plantGroup,
      stem,
      green,
      [0, height * 0.45, 0],
      [0.024, height * 0.9, 0.024],
    )
    for (let index = 0; index < stage * 2; index++) {
      const angle = index * 2.399
      const radius = spread * (1 - index * 0.047)
      const blade = piece(
        plantGroup,
        leaf,
        index % 2 ? green : light,
        [
          Math.cos(angle) * radius * 0.72,
          height * (0.26 + index / (stage * 3)),
          Math.sin(angle) * radius * 0.72,
        ],
        [radius, radius * 0.19, radius * (variety === 'Oats' ? 0.27 : 0.63)],
      )
      blade.rotation.set(0, -angle, 0.42)
    }

    if (stage < 3) return
    if (flower) {
      const petalCount =
        variety === 'Chamomile' ? 8 : variety === 'Nasturtium' ? 5 : 7
      for (let petal = 0; petal < petalCount; petal++) {
        const angle = (petal * Math.PI * 2) / petalCount
        piece(
          plantGroup,
          leaf,
          accent,
          [Math.cos(angle) * 0.107, height - 0.023, Math.sin(angle) * 0.107],
          [0.117, 0.043, variety === 'Nasturtium' ? 0.088 : 0.052],
        ).rotation.y = -angle
      }
      piece(
        plantGroup,
        leaf,
        variety === 'Chamomile' ? 0x9d9d9d : 0x5a5a5a,
        [0, height, 0],
        [0.078, 0.049, 0.078],
      )
    } else if (variety === 'Fern') {
      for (const angle of [0, 2.1, 4.2]) {
        const frond = new Group()
        frond.rotation.y = angle
        plantGroup.add(frond)
        piece(
          frond,
          stem,
          green,
          [0.12, 0.62, 0],
          [0.016, 0.55, 0.016],
        ).rotation.z = -0.57
        for (let step = 0; step < 4; step++) {
          const width = 0.14 - step * 0.024
          for (const side of [-1, 1]) {
            piece(
              frond,
              leaf,
              step % 2 ? light : accent,
              [0.079 + step * 0.071, 0.52 + step * 0.102, side * width * 0.67],
              [0.053, 0.018, width],
            ).rotation.y = side * 0.42
          }
        }
      }
    } else if (variety === 'Oats') {
      for (const side of [-1, 1]) {
        piece(
          plantGroup,
          stem,
          green,
          [side * 0.12, 0.73, 0],
          [0.012, 0.98, 0.012],
        ).rotation.z = side * -0.24
        for (let seed = 0; seed < 3; seed++) {
          piece(
            plantGroup,
            leaf,
            accent,
            [
              side * (0.2 + seed * 0.032),
              1.02 + seed * 0.105,
              seed % 2 ? -0.048 : 0.048,
            ],
            [0.04, 0.094, 0.042],
          ).rotation.z = side * 0.37
        }
      }
    } else {
      piece(
        plantGroup,
        leaf,
        accent,
        [0, height * 0.9, 0],
        [spread * 0.45, 0.14, spread * 0.54],
      ).rotation.z = 0.29
    }
  }

  spots.forEach(([x, z], slot) => {
    piece(
      bed,
      leaf,
      slot % 2 ? 0x5a5a5a : 0x626262,
      [x, -0.045, z],
      [0.36, 0.072, 0.23],
    )
    piece(bed, box, 0x3f3f3f, [x, -0.01, z + 0.27], [0.36, 0.014, 0.025])
  })

  let paintFrame: number | null = null

  function render() {
    if (paintFrame !== null) cancelAnimationFrame(paintFrame)
    paintFrame = null
    renderer.render(scene, camera)
  }

  function draw() {
    if (paintFrame === null) paintFrame = requestAnimationFrame(render)
  }

  let revealFrame: number | null = null
  let revealedPlants: typeof plants.children = []

  function clearReveal() {
    if (revealFrame === null) return false
    cancelAnimationFrame(revealFrame)
    revealFrame = null
    for (const plant of revealedPlants) plant.scale.setScalar(1)
    revealedPlants = []
    water.clear()
    return true
  }

  function revealGrowth(index: number, from: number, to: number) {
    clearReveal()
    revealedPlants = plants.children.filter(
      (_, slot) =>
        planting(index, slot, to).stage > planting(index, slot, from).stage,
    )
    if (!revealedPlants.length) return

    const drops = revealedPlants.flatMap(({ position }) =>
      [-1, 0, 1].map((side) => ({
        mesh: piece(
          water,
          stone,
          waterMaterial,
          [position.x + side * 0.17, 0, position.z + side * 0.06],
          [0.035, 0.084, 0.035],
        ),
        height: 1.1 + (1 - Math.abs(side)) * 0.24,
      })),
    )
    const start = performance.now()
    function animate(now: number) {
      const progress = Math.min((now - start) / 620, 1)
      if (progress === 1) {
        clearReveal()
        draw()
        return
      }
      const size = 1 - 0.25 * (1 - progress) ** 2
      for (const plant of revealedPlants) plant.scale.setScalar(size)
      for (const { mesh, height } of drops)
        mesh.position.y = height - progress * (height - 0.05)
      waterMaterial.opacity = Math.sin(progress * Math.PI) * 0.86
      draw()
      revealFrame = requestAnimationFrame(animate)
    }
    revealFrame = requestAnimationFrame(animate)
  }

  let view: ForestView | null = null
  let shownBed = -1
  let shownGrowth = -1
  let ambient = false
  let inView = true
  let clock = 0
  let lastFrame: number | null = null
  let animation: number | null = null
  let introduction: number | null = null
  let forestReveal: number | null = null
  let revealPoints: Point[] = []
  const bedTarget = new Vector3(clearing.x, 0.91, clearing.z)
  const wideTarget = new Vector3(0, 0.48, -0.9)
  const cameraOffset = new Vector3(12.5, 25, 33)
  const target = new Vector3()
  const overviewOffset = new Vector3(-141, 171, 101)
  function overviewSpan(count: number) {
    const extent = overviewExtent(count)
    return Math.max(count >= 500 ? overviewExtent(5000) : 24, extent)
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    const aspect = width / height
    const vertical = view?.overview
      ? Math.max(
          15 + overviewSpan(view.count) * 0.28,
          (26 + overviewSpan(view.count) * 0.4) / aspect,
        )
      : view
        ? Math.max(14.4, 22.2 / aspect)
        : Math.max(3, 3.6 / aspect)
    camera.left = -vertical * aspect
    camera.right = vertical * aspect
    camera.top = vertical
    camera.bottom = -vertical
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    draw()
  }

  function frameCamera(at: Vector3, zoom: number) {
    controls.target.copy(at)
    camera.position.copy(at).add(view?.overview ? overviewOffset : cameraOffset)
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    controls.update()
  }

  function closeZoom() {
    const aspect = host.clientWidth / Math.max(1, host.clientHeight)
    return Math.max(14.4, 22.2 / Math.max(0.5, aspect)) / 3.8
  }

  function resetCamera() {
    if (view) {
      if (view.overview) {
        const extent = overviewExtent(view.count)
        frameCamera(target.set(extent * 0.06, 1.7, -extent * 0.48), 1)
      } else if (view.close) frameCamera(bedTarget, closeZoom())
      else if (view.focus) {
        const { x, z, height = 1.15, zoom = 0.91 } = view.focus
        frameCamera(
          target.set(
            x,
            terrainHeight(view.grove, x, z, view.count) + height,
            z,
          ),
          Math.min(controls.maxZoom, closeZoom() * zoom),
        )
      } else if (groveRegion(view.grove, view.count).at >= 100) {
        frameCamera(target.set(0, 1.25, 9.1), 0.84)
      } else {
        frameCamera(wideTarget, 1)
      }
    } else {
      camera.position.set(5.9, 5.3, 6.7)
      controls.target.set(0, 0.13, 0)
      camera.zoom = 1
      camera.updateProjectionMatrix()
      controls.update()
    }
  }

  function stopIntroduction() {
    if (introduction === null) return
    introduction = null
    resetCamera()
  }

  function stopForestReveal() {
    if (forestReveal === null) return false
    forestReveal = null
    revealPoints = []
    forest.clearHighlight()
    return true
  }

  function animate(now: number) {
    animation = null
    if (!view || !inView || document.hidden) {
      lastFrame = null
      return
    }
    const elapsed = lastFrame === null ? 40 : now - lastFrame
    if (elapsed >= 38) {
      lastFrame = now
      if (ambient) {
        clock += Math.min(65, elapsed) / 1000
        forest.animate(clock)
      }
      if (introduction !== null) {
        const t = Math.min(1, (now - introduction) / 1280)
        const ease = t * t * (3 - 2 * t)
        frameCamera(
          target.copy(bedTarget).lerp(wideTarget, ease),
          closeZoom() ** (1 - ease),
        )
        if (t === 1) introduction = null
      }
      if (forestReveal !== null) {
        const t = Math.min(1, (now - forestReveal) / 660)
        if (t === 1) stopForestReveal()
        else forest.highlight(revealPoints, t)
      }
      render()
    }
    updateAnimation()
  }

  function updateAnimation() {
    const running =
      view &&
      !view.overview &&
      inView &&
      !document.hidden &&
      (ambient || introduction !== null || forestReveal !== null)
    if (running && animation === null)
      animation = requestAnimationFrame(animate)
    if (!running && animation !== null) {
      cancelAnimationFrame(animation)
      animation = null
      lastFrame = null
    }
  }

  function setBed(index: number, growth: number) {
    if (shownBed === index && shownGrowth === growth) return
    shownBed = index
    shownGrowth = growth
    plants.clear()
    sod.material = surface(bedMoss[index % bedMoss.length])
    for (let slot = 0; slot < PLANTS_PER_BED; slot++) {
      const { variety, stage } = planting(index, slot, growth)
      const [x, z] = spots[slot]
      if (stage) plant(variety, stage, x, z, slot * 1.1 + index * 0.4)
    }
  }

  resetCamera()
  resize()
  const observer = new ResizeObserver(() => {
    const close = view && (view.close || view.focus) && introduction === null
    const zoom = close ? camera.zoom / (camera.top / 3.8) : 1
    resize()
    if (close) {
      camera.zoom = closeZoom() * zoom
      camera.updateProjectionMatrix()
      draw()
    }
  })
  observer.observe(host)
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    updateAnimation()
  })
  visibility.observe(host)
  controls.addEventListener('change', draw)
  function interruptIntroduction() {
    introduction = null
    updateAnimation()
  }
  controls.addEventListener('start', interruptIntroduction)
  canvas.addEventListener('webglcontextlost', onContextLost)
  document.addEventListener('visibilitychange', updateAnimation)

  return {
    setView(
      index: number,
      growth: number,
      next: ForestView | null,
      intro: boolean,
    ) {
      const changedPlace =
        view?.overview !== next?.overview ||
        view?.grove !== next?.grove ||
        view?.close !== next?.close ||
        view?.focus?.x !== next?.focus?.x ||
        view?.focus?.z !== next?.focus?.z
      const changedGrowth = next
        ? view?.count !== next.count
        : shownGrowth !== growth || shownBed !== index
      if (!changedPlace && !changedGrowth && !intro) return
      clearReveal()
      stopForestReveal()
      if (changedPlace) introduction = null
      overview.root.visible = Boolean(next?.overview)
      forest.root.visible = Boolean(next && !next.overview)
      planter.visible = !next || (next.grove === 0 && !next.overview)
      if (next?.overview) {
        if (!view?.overview || changedGrowth) overview.place(next.count)
      } else if (next) {
        if (view?.overview || view?.grove !== next.grove || changedGrowth) {
          forest.place(next.grove, next.count)
          forest.animate(clock)
        }
        planter.position.set(clearing.x, 0.84, clearing.z)
        setBed(0, GROWTH_PER_BED)
      } else {
        planter.position.set(0, 0, 0)
        setBed(index, growth)
      }
      view = next
      controls.maxZoom = next?.overview ? 3.3 : next ? 11.5 : 1.6
      scene.background = new Color(next ? 0x262626 : 0x212121)
      if (changedPlace || intro || (next?.overview && changedGrowth)) {
        if (intro) {
          introduction = performance.now()
          frameCamera(bedTarget, closeZoom())
        } else {
          resetCamera()
        }
        resize()
      }
      draw()
      updateAnimation()
    },
    setMotion(enabled: boolean, reduce: boolean) {
      ambient = enabled && !reduce
      if (!ambient) stopIntroduction()
      if (reduce) {
        clearReveal()
        stopForestReveal()
      }
      draw()
      updateAnimation()
    },
    revealGrowth,
    revealForest(range: WateringRange) {
      if (!view || view.overview) return
      const offset = view.grove * TREES_PER_GROVE
      const points: Point[] = groveTrees(range.to, view.grove).filter(
        ({ slot }) => offset + slot >= forestCount(range.from),
      )
      const before = groveWildlife(range.from, view.grove)
      points.push(
        ...groveWildlife(range.to, view.grove)
          .filter((animal) => !before.includes(animal))
          .map((animal) => wildlifePoint(animal, view!.grove)),
      )
      if (!points.length) return
      revealPoints = points
      forestReveal = performance.now()
      updateAnimation()
    },
    stopReveal() {
      const hadForestReveal = stopForestReveal()
      if (clearReveal() || hadForestReveal) draw()
      updateAnimation()
    },
    moveCamera(action: CameraAction) {
      stopIntroduction()
      if (action === 'reset') resetCamera()
      if (action === 'left' || action === 'right') {
        camera.position.sub(controls.target)
        const angle = ((action === 'left' ? -1 : 1) * Math.PI) / 8
        const { x, z } = camera.position
        camera.position.x = x * Math.cos(angle) + z * Math.sin(angle)
        camera.position.z = z * Math.cos(angle) - x * Math.sin(angle)
        camera.position.add(controls.target)
        controls.update()
      }
      if (action === 'closer' || action === 'farther') {
        const factor = action === 'closer' ? 1.17 : 1 / 1.17
        camera.zoom = Math.min(
          controls.maxZoom,
          Math.max(controls.minZoom, camera.zoom * factor),
        )
        camera.updateProjectionMatrix()
      }
      draw()
    },
    dispose() {
      clearReveal()
      stopForestReveal()
      if (animation !== null) cancelAnimationFrame(animation)
      if (paintFrame !== null) cancelAnimationFrame(paintFrame)
      observer.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', updateAnimation)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      controls.removeEventListener('change', draw)
      controls.removeEventListener('start', interruptIntroduction)
      controls.dispose()
      for (const geometry of [box, stone, leaf, stem, circle])
        geometry.dispose()
      for (const material of materials.values()) material.dispose()
      shadow.dispose()
      waterMaterial.dispose()
      renderer.dispose()
      if (!context.isContextLost()) renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
