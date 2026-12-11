import {
  CanvasTexture,
  Color,
  Fog,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three'
import { scatter, clearing, valleyEnd } from '../forest'
import {
  overviewBank,
  overviewExtent,
  overviewRiver,
  reachDistance,
} from '../landscape'
import { regionGrove, unlockedRegions, type RegionId } from '../regions'
import { worldScale, type WorldScale } from '../world-progress'
import { terrainHeight } from './forest-renderer'
import type { CameraAction, ForestView } from './garden-renderer'

export function makeWorldCamera(
  canvas: HTMLCanvasElement,
  draw: () => void,
  scaleChange: (scale: WorldScale) => void,
  visitRegion?: (region: RegionId) => void,
) {
  const camera = new PerspectiveCamera(49, 1, 0.08, 1100)
  const horizon = new Group()
  const globe = new Group()
  const sky = new Color(0xa9cbd9)
  const farSky = new Color(0x181e2d)
  const fog = new Fog(0xb6ced0, 30, 175)
  const ridgeShape = new IcosahedronGeometry(1, 1)
  const groundShape = new PlaneGeometry(430, 490)
  const groundPaint = new MeshStandardMaterial({
    color: 0x779052,
    roughness: 1,
  })
  const hillPaint = [0x7a9a73, 0x668e81, 0x87a890, 0x9db1a6].map(
    (color) =>
      new MeshStandardMaterial({ color, roughness: 1, flatShading: true }),
  )
  const cloudPaint = new MeshBasicMaterial({
    color: 0xf4f3e9,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  })
  const ground = new Mesh(groundShape, groundPaint)
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, -0.65, -85)
  horizon.add(ground)
  const hills: Mesh[] = []
  for (let i = 0; i < 24; i++) {
    const hill = new Mesh(ridgeShape, hillPaint[i % hillPaint.length])
    const angle = (i / 24) * Math.PI * 2
    const distance = 50 + scatter(565 + i) * 29
    hill.position.set(
      Math.cos(angle) * distance,
      -3,
      Math.sin(angle) * distance,
    )
    hill.scale.set(
      9 + scatter(i + 179) * 20,
      5.7 + scatter(i + 402) * 9,
      10 + scatter(311 + i) * 15,
    )
    hill.rotation.y = i * 0.7
    hills.push(hill)
    horizon.add(hill)
  }
  for (let i = 0; i < 14; i++) {
    const cloud = new Group()
    const angle = (i / 14) * Math.PI * 2
    cloud.position.set(
      Math.cos(angle) * 48,
      9 + scatter(i + 111) * 16,
      Math.sin(angle) * 48,
    )
    for (let j = 0; j < 4; j++) {
      const lobe = new Mesh(ridgeShape, cloudPaint)
      lobe.position.set(j * 2.1, scatter(i * 10 + j) * 1.2, j % 2)
      lobe.scale.set(2.1, 0.74 + j * 0.13, 1.3)
      cloud.add(lobe)
    }
    horizon.add(cloud)
  }
  const sphere = new SphereGeometry(34, 72, 48)
  const map = document.createElement('canvas')
  map.width = 1536
  map.height = 768
  const mapTexture = new CanvasTexture(map)
  mapTexture.colorSpace = SRGBColorSpace
  const globePaint = new MeshStandardMaterial({
    map: mapTexture,
    roughness: 0.85,
  })
  const planet = new Mesh(sphere, globePaint)
  globe.add(planet)
  const cursor = new Vector2()
  const ray = new Raycaster()
  const markers: { u: number; v: number; id: RegionId }[] = []

  let view: ForestView | null = null
  let countOnMap = -1
  let zoom = 0
  let yaw = 0
  let pitch = 0
  let scale: WorldScale | null = null
  let reduced = false
  let frame = 0
  let targetZoom = 0
  const target = new Vector3()
  const offset = new Vector3()
  const axis = new Vector3(0, 1, 0)
  const pointers = new Map<number, [number, number]>()
  let press: { id: number; x: number; y: number } | null = null
  const maxMapReach = 269

  function paintMap(count: number) {
    if (countOnMap === count) return
    countOnMap = count
    const painter = map.getContext('2d')
    if (!painter) return
    painter.fillStyle = '#3e7a91'
    painter.fillRect(0, 0, map.width, map.height)
    for (let i = 0; i < 420; i++) {
      const y = scatter(i + 990) * map.height
      const x = scatter(i + 657) * map.width
      painter.fillStyle = i % 2 ? '#79a8b43a' : '#254e6860'
      painter.fillRect(x, y, 9 + scatter(i + 452) * 45, 0.8)
    }
    const u = (x: number) => 1168 + x * 3.15
    const v = (distance: number) => 624 - distance * 1.72
    painter.beginPath()
    painter.moveTo(u(0), v(0) + 28)
    for (let d = 0; d <= maxMapReach; d += 3)
      painter.lineTo(u(overviewBank(d, -1) - 4 * Math.sin(d / 11)), v(d))
    painter.quadraticCurveTo(
      u(overviewRiver(maxMapReach) + 4),
      v(maxMapReach) - 43,
      u(overviewBank(maxMapReach, 1) + 5 * Math.sin(maxMapReach / 19)),
      v(maxMapReach),
    )
    for (let d = maxMapReach - 3; d >= 0; d -= 3)
      painter.lineTo(u(overviewBank(d, 1) + 5 * Math.sin(d / 19)), v(d))
    painter.closePath()
    painter.fillStyle = '#8fa66e'
    painter.fill()
    painter.lineWidth = 3
    painter.strokeStyle = '#a6bc9c'
    painter.stroke()
    painter.save()
    painter.clip()
    for (let i = 0; i < 650; i++) {
      const d = scatter(i + 739) * maxMapReach
      const side = scatter(i + 344) > 0.42 ? 1 : -1
      const x =
        overviewRiver(d) +
        (overviewBank(d, side) - overviewRiver(d)) *
          (0.25 + 0.78 * scatter(i + 856))
      painter.fillStyle = ['#64875f', '#759768', '#9f9e71', '#5f8167'][i % 4]
      painter.beginPath()
      painter.ellipse(
        u(x),
        v(d),
        4 + scatter(i + 736) * 16,
        1 + scatter(i + 499) * 8,
        d * 0.26,
        0,
        Math.PI * 2,
      )
      painter.fill()
    }
    painter.restore()
    painter.beginPath()
    for (let d = -13; d <= maxMapReach - 3; d += 1) {
      const x = u(overviewRiver(Math.max(0, d)))
      if (d === -13) painter.moveTo(x, v(d))
      else painter.lineTo(x, v(d))
    }
    painter.strokeStyle = '#619aae'
    painter.lineWidth = 5.5
    painter.stroke()
    markers.length = 0
    for (const region of unlockedRegions(count)) {
      const d = reachDistance(regionGrove(region) + 0.48)
      const x = u(overviewRiver(d)) + 15
      markers.push({
        u: x / map.width,
        v: 1 - v(d) / map.height,
        id: region.id,
      })
      painter.beginPath()
      painter.arc(x, v(d), 5.2, 0, Math.PI * 2)
      painter.fillStyle = '#f6e7b5'
      painter.fill()
      painter.strokeStyle = '#394f49'
      painter.lineWidth = 1.65
      painter.stroke()
    }
    mapTexture.needsUpdate = true
  }

  function update() {
    const next = worldScale(zoom)
    if (scale !== next) {
      scale = next
      scaleChange(next)
    }
    if (next === 'Globe') {
      paintMap(view?.count ?? 0)
      const t = (zoom - 0.865) / 0.135
      target.set(0, 0, 0)
      const fit = camera.aspect < 1 ? 1 / Math.max(0.35, camera.aspect) : 1
      offset.set(0, 0, (88 + t * 34) * fit)
      globe.rotation.set(0.23 + pitch * 0.65, Math.PI + 0.02 + yaw, 0.05)
    } else if (next === 'Regions') {
      const t = (zoom - 0.565) / 0.3
      const extent = overviewExtent(view?.count ?? 18)
      const reach = Math.min(extent, reachDistance((view?.grove ?? 0) + 0.48))
      const scope =
        (view?.count ?? 0) >= 500
          ? Math.max(overviewExtent(5000), extent)
          : extent
      const span = 17 + (scope * 0.88 + 19) * t
      const center = reach + (extent * 0.46 - reach) * t
      target.set(overviewRiver(center), 1.3, -center)
      const fit = Math.max(1, 0.86 / camera.aspect)
      offset.set(span * 0.28, span * (0.95 + t * 0.35), span * 1.2 * fit)
    } else {
      const grove = view?.grove ?? 0
      const focus = view?.focus
      const land = Boolean(view)
      const t = Math.max(0, Math.min(1, zoom / 0.565))
      const bed = !grove && !focus
      const tx =
        focus?.x ??
        (bed && land
          ? clearing.x + (view?.close ? 0 : camera.aspect < 0.66 ? 0.65 : 1.35)
          : 0)
      const tz =
        focus?.z ?? (bed && land ? clearing.z - (view?.close ? 0 : 0.35) : 0.8)
      const base = land
        ? focus
          ? terrainHeight(grove, tx, tz, view!.count)
          : bed
            ? 0.56
            : 0.08
        : 0
      const near =
        focus?.distance ??
        (focus ? 6.6 : bed ? (land && !view?.close ? 7.6 : 5.9) : 10.8)
      const fit = camera.aspect < 0.66 ? 1.22 : 1
      target.set(
        tx * (1 - t * 0.78),
        base + (focus?.height ?? 0.52) * (1 - t) + t * 1.7,
        tz + (valleyEnd * 0.39 - tz) * t,
      )
      offset.set(
        bed && land && !view?.close ? -0.43 * (1 - t) : 0.16 * near,
        (focus?.lift ?? (focus?.height ? 1.5 : bed && land ? 1.86 : 1.42)) +
          t * 17 +
          pitch * (2.3 + t * 7),
        (near * (1 + Math.min(0, zoom) * 1.7) + t * 30) * fit,
      )
      offset.y = Math.max(0.95, offset.y)
      if (land && bed) offset.applyAxisAngle(axis, -0.21)
      if (focus?.angle) offset.applyAxisAngle(axis, (1 - t) * focus.angle)
    }
    if (next !== 'Globe') offset.applyAxisAngle(axis, yaw)
    camera.position.copy(target).add(offset)
    camera.lookAt(target)
    draw()
  }

  function cancelTransition() {
    cancelAnimationFrame(frame)
    frame = 0
    targetZoom = zoom
  }

  function setZoom(value: number, smooth = false) {
    targetZoom = Math.max(-0.19, Math.min(1, value))
    if (!smooth || reduced) {
      cancelAnimationFrame(frame)
      frame = 0
      zoom = targetZoom
      update()
      return
    }
    if (
      Math.abs(targetZoom - zoom) < 0.24 &&
      targetZoom <= 0.18 &&
      zoom <= 0.18
    ) {
      setZoom(targetZoom)
      return
    }
    if (frame) return
    const step = () => {
      const delta = targetZoom - zoom
      zoom = Math.abs(delta) < 0.002 ? targetZoom : zoom + delta * 0.24
      update()
      frame = zoom === targetZoom ? 0 : requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  function pointerDown(event: PointerEvent) {
    if (event.button !== 0) return
    cancelTransition()
    if (pointers.size === 0)
      press = { id: event.pointerId, x: event.clientX, y: event.clientY }
    else press = null
    pointers.set(event.pointerId, [event.clientX, event.clientY])
    canvas.setPointerCapture(event.pointerId)
  }

  function pointerMove(event: PointerEvent) {
    const old = pointers.get(event.pointerId)
    if (!old) return
    const next: [number, number] = [event.clientX, event.clientY]
    if (press && Math.hypot(next[0] - press.x, next[1] - press.y) > 7)
      press = null
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1]
    pointers.set(event.pointerId, next)
    if (other) {
      const gap = (p: [number, number]) =>
        Math.hypot(p[0] - other[0], p[1] - other[1])
      setZoom(zoom + (gap(old) - gap(next)) / 270)
      return
    }
    yaw -= (next[0] - old[0]) * 0.007
    pitch = Math.max(-0.65, Math.min(1.05, pitch + (next[1] - old[1]) * 0.009))
    update()
  }

  function pointerUp(event: PointerEvent) {
    pointers.delete(event.pointerId)
    const clicked = press?.id === event.pointerId && event.type === 'pointerup'
    press = null
    if (!clicked || worldScale(zoom) !== 'Globe' || !visitRegion) return
    const rect = canvas.getBoundingClientRect()
    cursor.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      ((event.clientY - rect.top) / rect.height) * -2 + 1,
    )
    ray.setFromCamera(cursor, camera)
    const uv = ray.intersectObject(planet)[0]?.uv
    if (!uv) return
    let nearest: RegionId | null = null
    let distance = 0.021
    for (const marker of markers) {
      const gap = Math.hypot((uv.x - marker.u) * 1.5, uv.y - marker.v)
      if (gap >= distance) continue
      nearest = marker.id
      distance = gap
    }
    if (nearest) visitRegion(nearest)
  }

  function wheel(event: WheelEvent) {
    event.preventDefault()
    const unit = event.deltaMode === 0 ? 0.0011 : 0.03
    setZoom(
      targetZoom + Math.max(-0.23, Math.min(0.23, event.deltaY * unit)),
      true,
    )
  }

  function move(action: CameraAction) {
    if (action === 'reset') {
      yaw = 0
      pitch = 0
      setZoom(0, true)
    } else if (action === 'closer' || action === 'farther') {
      setZoom(targetZoom + (action === 'closer' ? -0.18 : 0.18), true)
    } else {
      yaw += action === 'left' ? -0.31 : 0.31
      update()
    }
  }

  function handleKey(event: KeyboardEvent) {
    const action = (
      {
        '+': 'closer',
        '=': 'closer',
        '-': 'farther',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        Home: 'reset',
      } as Record<string, CameraAction>
    )[event.key]
    if (!action || event.metaKey || event.ctrlKey || event.altKey) return
    event.preventDefault()
    move(action)
  }

  canvas.addEventListener('pointerdown', pointerDown)
  canvas.addEventListener('pointermove', pointerMove)
  canvas.addEventListener('pointerup', pointerUp)
  canvas.addEventListener('pointercancel', pointerUp)
  canvas.addEventListener('lostpointercapture', pointerUp)
  canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.addEventListener('keydown', handleKey)
  canvas.tabIndex = -1
  canvas.setAttribute(
    'aria-label',
    'Explore landscape. Arrow keys rotate, plus and minus zoom, and Home resets the camera.',
  )

  return {
    camera,
    horizon,
    globe,
    sky,
    farSky,
    fog,
    move,
    setView(next: ForestView | null, changedPlace: boolean) {
      view = next
      const coastal = (next?.grove ?? 0) >= 103 && (next?.grove ?? 0) <= 134
      const grassland = (next?.grove ?? 0) >= 207 && (next?.grove ?? 0) <= 245
      groundPaint.color.setHex(
        coastal ? 0x638e9a : grassland ? 0x9c9b58 : 0x779052,
      )
      hills.forEach((hill, i) => {
        hill.visible = !coastal || i % 3 === 0
      })
      if (changedPlace) {
        cancelTransition()
        yaw = 0
        pitch = 0
        zoom = next?.overview ? 0.77 : 0
        targetZoom = zoom
      }
      update()
    },
    resize(aspect: number) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      update()
    },
    scale: () => worldScale(zoom),
    mist() {
      if (reduced) return 0
      return (
        Math.max(
          0,
          1 -
            Math.min(
              Math.abs(zoom - 0.565) / 0.043,
              Math.abs(zoom - 0.865) / 0.036,
            ),
        ) * 0.76
      )
    },
    reduceMotion(value: boolean) {
      reduced = value
    },
    dispose() {
      cancelTransition()
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointermove', pointerMove)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('pointercancel', pointerUp)
      canvas.removeEventListener('lostpointercapture', pointerUp)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('keydown', handleKey)
      ;[
        ridgeShape,
        groundShape,
        sphere,
        groundPaint,
        ...hillPaint,
        cloudPaint,
        mapTexture,
        globePaint,
      ].forEach((resource) => resource.dispose())
    },
  }
}
