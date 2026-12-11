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
  PlaneGeometry,
  ShaderMaterial,
  Scene,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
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
import { makeWorldCamera, type CameraActions } from './world-camera'
import type { WorldScale } from '../world-progress'

const palette: Record<Variety, [number, number, number]> = {
  Basil: [0x376c42, 0x588247, 0x8ba15a],
  Calendula: [0x487345, 0x75964b, 0xf3ab49],
  Oats: [0x729451, 0x97ab60, 0xdbbb73],
  Nasturtium: [0x47774a, 0x76a260, 0xdc7846],
  Fern: [0x36664c, 0x6b965b, 0x8ab769],
  Chamomile: [0x5c7e47, 0x7b9b62, 0xfff8df],
}
const bedMoss = [0x779352, 0x74884e, 0x82985a, 0x738c56]

export type ForestView = {
  grove: number
  overview?: boolean
  count: number
  close: boolean
  focus: Point | null
  visit?: number
}

export type CameraAction = 'left' | 'right' | 'closer' | 'farther' | 'reset'

export function mountGardenScene(
  host: HTMLDivElement,
  onContextLost: () => void,
  onScale?: (scale: WorldScale) => void,
  actions: CameraActions = {},
) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context })
  let nativeRate = 1
  let renderRate = 1
  let frameCost = 8
  let measured = 0
  host.append(canvas)

  const scene = new Scene()
  scene.background = new Color(0x2b2b2b)
  scene.add(new HemisphereLight(0xf2f8ff, 0x887963, 2.25))
  const sun = new DirectionalLight(0xfff0ce, 2.2)
  sun.position.set(-4, 8, 3)
  scene.add(sun)

  const camera = new OrthographicCamera(-4, 4, 3, -3, 0.1, 700)
  const controls = new OrbitControls(camera, canvas)
  controls.enabled = !onScale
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
    color: 0x374735,
    opacity: 0.105,
    transparent: true,
    depthWrite: false,
  })
  const waterMaterial = new MeshBasicMaterial({
    color: 0x93bbcf,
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
  const world = onScale
    ? makeWorldCamera(
        canvas,
        draw,
        (scale) => {
          onScale(scale)
          updateAnimation()
        },
        actions,
      )
    : null
  if (world) scene.add(world.horizon, world.spaceScene)
  let overviewCount = -1
  const regionalSky = new Color()
  const upperSky = new Color(0x567889)
  let blendTargets: [WebGLRenderTarget, WebGLRenderTarget] | null = null
  const compositeScene = new Scene()
  const compositeCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  compositeCamera.position.z = 1
  const compositeGeometry = new PlaneGeometry(2, 2)
  const composite = new ShaderMaterial({
    vertexShader: `varying vec2 pixel; void main() { pixel = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `
      varying vec2 pixel;
      uniform float blend;
      uniform sampler2D ground;
      uniform sampler2D sky;
      void main() {
        gl_FragColor = mix(texture2D(ground,pixel),texture2D(sky,pixel),blend);
        #include <colorspace_fragment>
      }`,
    uniforms: {
      blend: { value: 0 },
      ground: { value: null },
      sky: { value: null },
    },
  })
  compositeScene.add(new Mesh(compositeGeometry, composite))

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
  piece(bed, box, 0x67533b, [0, -0.44, 0], [5.15, 0.29, 3.82])
  piece(bed, box, 0x8c7551, [0, -0.29, 0], [5.22, 0.13, 3.89])
  const sod = piece(bed, box, bedMoss[0], [0, -0.19, 0], [5.13, 0.12, 3.8])
  piece(bed, box, 0x534232, [0, -0.12, 0], [4.52, 0.18, 3.24])

  for (const side of [-1, 1]) {
    piece(bed, box, 0x92724d, [0, -0.015, side * 1.66], [4.83, 0.26, 0.21])
    piece(bed, box, 0x9b7a53, [side * 2.31, -0.015, 0], [0.21, 0.26, 3.15])
    for (const end of [-1, 1]) {
      piece(
        bed,
        box,
        0xb59b71,
        [side * 2.33, 0.018, end * 1.68],
        [0.28, 0.32, 0.28],
      )
    }
    for (let row = 0; row < 6; row++) {
      piece(
        bed,
        box,
        row % 2 ? 0x6b503e : 0x644735,
        [-1.97 + row * 0.72, -0.018, side * (0.96 + (row % 3) * 0.14)],
        [0.46, 0.022, 0.028],
      ).rotation.y = side * 0.09
    }
  }

  for (let index = 0; index < 13; index++) {
    const right = index % 2 === 0
    const x = (right ? 1 : -1) * (1.75 + (index % 4) * 0.14)
    const z = -1.38 + ((index * 11) % 25) * 0.113
    const tint = [0x74854e, 0x93bbcf, 0x8e9871][index % 3]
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
        blade === 0 ? 0x74884e : 0x9da15f,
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
        variety === 'Chamomile' ? 0xd8ad55 : 0x604836,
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
      slot % 2 ? 0x604836 : 0x745746,
      [x, -0.045, z],
      [0.36, 0.072, 0.23],
    )
    piece(bed, box, 0x493727, [x, -0.01, z + 0.27], [0.36, 0.014, 0.025])
  })

  let paintFrame: number | null = null

  function selectLayer(layer: 'local' | 'regions' | 'orbit') {
    if (!world) return camera
    const local = layer === 'local'
    const regional = layer === 'regions'
    if (regional && overviewCount !== (view?.count ?? 0)) {
      overviewCount = view?.count ?? 0
      overview.place(overviewCount)
    }
    const curvature = world.curvature()
    world.spaceScene.visible = layer === 'orbit'
    world.horizon.visible = local
    scene.background = local
      ? world.sky
      : regional
        ? regionalSky.copy(world.sky).lerp(upperSky, curvature)
        : world.farSky
    scene.fog = local ? world.fog : null
    overview.root.visible = regional
    if (regional) overview.curvature(curvature)
    forest.root.visible = local && Boolean(view)
    planter.visible = local && (!view || view.grove === 0)
    return local
      ? world.camera
      : regional
        ? world.regionalCamera
        : world.orbitCamera
  }

  function blend(
    near: 'local' | 'regions',
    far: 'regions' | 'orbit',
    weight: number,
  ) {
    const ratio = Math.min(renderRate, 1.35)
    const width = Math.max(1, Math.round(host.clientWidth * ratio))
    const height = Math.max(1, Math.round(host.clientHeight * ratio))
    blendTargets ??= [
      new WebGLRenderTarget(width, height, { samples: 2 }),
      new WebGLRenderTarget(width, height, { samples: 2 }),
    ]
    for (const [index, layer] of [near, far].entries()) {
      const pass = blendTargets[index]
      pass.setSize(width, height)
      renderer.setRenderTarget(pass)
      renderer.render(scene, selectLayer(layer))
    }
    renderer.setRenderTarget(null)
    composite.uniforms.blend.value = weight
    composite.uniforms.ground.value = blendTargets[0].texture
    composite.uniforms.sky.value = blendTargets[1].texture
    renderer.render(compositeScene, compositeCamera)
  }

  function render() {
    if (paintFrame !== null) cancelAnimationFrame(paintFrame)
    paintFrame = null
    const started = performance.now()
    if (!world) renderer.render(scene, camera)
    else {
      const { regions, space } = world.layers()
      if (space > 0 && space < 1) blend('regions', 'orbit', space)
      else if (regions > 0 && regions < 1) blend('local', 'regions', regions)
      else
        renderer.render(
          scene,
          selectLayer(
            space === 1 ? 'orbit' : regions === 1 ? 'regions' : 'local',
          ),
        )
    }
    if (world && inView && ambient) {
      frameCost = frameCost * 0.91 + (performance.now() - started) * 0.09
      if (++measured === 30) {
        measured = 0
        const desired =
          frameCost > 20
            ? renderRate * 0.89
            : frameCost < 9
              ? renderRate + 0.1
              : renderRate
        const resolution = Math.min(nativeRate, Math.max(0.85, desired))
        if (Math.abs(resolution - renderRate) >= 0.075) {
          renderRate = resolution
          renderer.setPixelRatio(renderRate)
          world.pixels(renderRate)
          draw()
        }
      }
    }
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
  const overviewOffset = new Vector3(49, 295, 166)
  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    const aspect = width / height
    const vertical = view?.overview
      ? Math.max(
          overviewExtent(view.count) * 0.91 + 5,
          (overviewExtent(view.count) * 1.14 + 5) / aspect,
        )
      : view
        ? Math.max(14.4, 22.2 / aspect)
        : Math.max(3, 3.6 / aspect)
    camera.left = -vertical * aspect
    camera.right = vertical * aspect
    camera.top = vertical
    camera.bottom = -vertical
    camera.updateProjectionMatrix()
    nativeRate = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(3650000 / (width * height)),
    )
    renderRate = nativeRate
    renderer.setPixelRatio(renderRate)
    renderer.setSize(width, height, false)
    world?.pixels(renderRate)
    world?.resize(aspect)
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
        frameCamera(target.set(0, 1.7, 0), 1)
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
        if (!world || world.layers().regions < 1) forest.animate(clock)
        world?.animate(clock)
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
      (world || !view.overview) &&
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
        view?.visit !== next?.visit ||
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
      if (!world && next?.overview) {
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
      world?.setView(next, changedPlace || shownBed === -1)
      scene.background = new Color(next ? 0xb8cdd0 : 0xc1d2ca)
      if (
        !world &&
        (changedPlace || intro || (next?.overview && changedGrowth))
      ) {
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
      world?.reduceMotion(reduce)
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
    revealArrivals(points: Point[]) {
      if (!view || view.overview) return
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
      if (world) {
        world.move(action)
        return
      }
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
      world?.dispose()
      overview.dispose()
      forest.dispose()
      controls.dispose()
      for (const geometry of [box, stone, leaf, stem, circle])
        geometry.dispose()
      for (const material of materials.values()) material.dispose()
      shadow.dispose()
      waterMaterial.dispose()
      renderer.dispose()
      if (!context.isContextLost()) renderer.forceContextLoss()
      canvas.remove()
      blendTargets?.forEach((target) => target.dispose())
      compositeGeometry.dispose()
      composite.dispose()
    },
  }
}
