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
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { planting, PLANTS_PER_BED, type Stage, type Variety } from '../garden'

const palette: Record<Variety, [number, number, number]> = {
  Basil: [0x486c43, 0x829851, 0xb3c078],
  Calendula: [0x536d39, 0x859850, 0xeeb451],
  Oats: [0x657946, 0x97a05c, 0xd8b873],
  Nasturtium: [0x476a49, 0x739555, 0xd97755],
  Fern: [0x456c48, 0x72935b, 0x9eba76],
  Chamomile: [0x5a774b, 0x92a461, 0xfff4cc],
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
  scene.background = new Color(0xe9ebdc)
  scene.add(new HemisphereLight(0xfffbea, 0x899188, 2))
  const sun = new DirectionalLight(0xffedcf, 2.1)
  sun.position.set(-4, 8, 3)
  scene.add(sun)

  const camera = new OrthographicCamera(-4, 4, 3, -3, 0.1, 50)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.minPolarAngle = Math.PI * 0.22
  controls.maxPolarAngle = Math.PI * 0.4
  controls.minZoom = 0.85
  controls.maxZoom = 1.6

  const box = new BoxGeometry()
  const stone = new IcosahedronGeometry(1, 0)
  const leaf = new IcosahedronGeometry(1, 1)
  const stem = new CylinderGeometry(0.72, 1, 1, 6)
  const circle = new CircleGeometry(1, 24)
  const materials = new Map<number, Material>()
  const shadow = new MeshBasicMaterial({
    color: 0x3c442f,
    opacity: 0.105,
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

  const bed = new Group()
  const plants = new Group()
  scene.add(bed, plants)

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
  piece(bed, box, 0x806044, [0, -0.44, 0], [5.15, 0.29, 3.82])
  piece(bed, box, 0xb58a60, [0, -0.29, 0], [5.22, 0.13, 3.89])
  piece(bed, box, 0x91945d, [0, -0.19, 0], [5.13, 0.12, 3.8])
  piece(bed, box, 0x684c37, [0, -0.12, 0], [4.52, 0.18, 3.24])

  for (const side of [-1, 1]) {
    piece(bed, box, 0xb98d60, [0, -0.015, side * 1.66], [4.83, 0.26, 0.21])
    piece(bed, box, 0xc59a6f, [side * 2.31, -0.015, 0], [0.21, 0.26, 3.15])
    for (const end of [-1, 1]) {
      piece(
        bed,
        box,
        0xd3ac80,
        [side * 2.33, 0.018, end * 1.68],
        [0.28, 0.32, 0.28],
      )
    }
    for (let row = 0; row < 6; row++) {
      piece(
        bed,
        box,
        row % 2 ? 0x906a4c : 0x876044,
        [-1.97 + row * 0.72, -0.018, side * (0.96 + (row % 3) * 0.14)],
        [0.46, 0.022, 0.028],
      ).rotation.y = side * 0.09
    }
  }

  for (let index = 0; index < 13; index++) {
    const right = index % 2 === 0
    const x = (right ? 1 : -1) * (1.75 + (index % 4) * 0.14)
    const z = -1.38 + ((index * 11) % 25) * 0.113
    const tint = [0x977f65, 0xb19b7f, 0x9f886b][index % 3]
    piece(
      bed,
      stone,
      tint,
      [x, 0.013, z],
      [0.055 + (index % 3) * 0.022, 0.039, 0.058],
    )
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
      [0.36, 0.72, 1.07][stage - 1] * (variety === 'Oats' ? 1.25 : 1)
    const spread = [0.16, 0.23, 0.28][stage - 1]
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
      for (let petal = 0; petal < 6; petal++) {
        const angle = (petal * Math.PI) / 3
        piece(
          plantGroup,
          leaf,
          accent,
          [Math.cos(angle) * 0.107, height - 0.023, Math.sin(angle) * 0.107],
          [0.117, 0.043, 0.066],
        ).rotation.y = -angle
      }
      piece(
        plantGroup,
        leaf,
        variety === 'Chamomile' ? 0xc99a38 : 0x88512d,
        [0, height, 0],
        [0.078, 0.049, 0.078],
      )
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
      slot % 2 ? 0x77543a : 0x805c3e,
      [x, -0.045, z],
      [0.36, 0.072, 0.23],
    )
    piece(bed, box, 0x543b2b, [x, -0.01, z + 0.27], [0.36, 0.014, 0.025])
  })

  function draw() {
    renderer.render(scene, camera)
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    const aspect = width / height
    const vertical = Math.max(3, 3.6 / aspect)
    camera.left = -vertical * aspect
    camera.right = vertical * aspect
    camera.top = vertical
    camera.bottom = -vertical
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    draw()
  }

  function resetCamera() {
    camera.position.set(5.9, 5.3, 6.7)
    controls.target.set(0, 0.13, 0)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.update()
  }

  resetCamera()
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  controls.addEventListener('change', draw)
  canvas.addEventListener('webglcontextlost', onContextLost)

  return {
    setBed(index: number, growth: number) {
      plants.clear()
      for (let slot = 0; slot < PLANTS_PER_BED; slot++) {
        const { variety, stage } = planting(index, slot, growth)
        const [x, z] = spots[slot]
        if (stage) plant(variety, stage, x, z, slot * 1.1 + index * 0.4)
      }
      draw()
    },
    moveCamera(action: CameraAction) {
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
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', onContextLost)
      controls.removeEventListener('change', draw)
      controls.dispose()
      for (const geometry of [box, stone, leaf, stem, circle])
        geometry.dispose()
      for (const material of materials.values()) material.dispose()
      shadow.dispose()
      renderer.dispose()
      if (!context.isContextLost()) renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
