import {
  Color,
  Fog,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Vector2,
  Vector3,
} from 'three'
import { scatter, clearing, valleyEnd } from '../forest'
import {
  ease,
  grovePosition,
  mapRegion,
  nearestGrove,
  surveyExtent,
} from '../landscape'
import { unlockedRegions, type RegionId } from '../regions'
import {
  isOrbital,
  worldScale,
  zoomLimits,
  type WorldScale,
} from '../world-progress'
import { terrainHeight } from './forest-renderer'
import type { CameraAction, ForestView } from './garden-renderer'
import { makeOrbitArt } from './orbit-renderer'

export type CameraActions = {
  region?: (region: RegionId) => void
  grove?: (grove: number) => void
  reset?: () => void
}

export function makeWorldCamera(
  canvas: HTMLCanvasElement,
  draw: () => void,
  scaleChange: (scale: WorldScale) => void,
  actions: CameraActions,
) {
  const camera = new PerspectiveCamera(49, 1, 0.08, 180)
  const regionalCamera = new PerspectiveCamera(48, 1, 1, 3200)
  const orbitCamera = new PerspectiveCamera(45, 1, 0.8, 2100)
  const horizon = new Group()
  const spaceScene = new Group()
  const sky = new Color(0xa9cbd9)
  const farSky = new Color(0x050c1b)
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
  ground.position.set(0, -0.339, -85)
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
  const clouds: Group[] = []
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
    cloud.userData.startX = cloud.position.x
    clouds.push(cloud)
    horizon.add(cloud)
  }
  let orbit: ReturnType<typeof makeOrbitArt> | null = null
  let pixelRate = 1
  let view: ForestView | null = null
  let zoom = 0
  let yaw = 0
  let pitch = 0
  let scale: WorldScale | null = null
  let reduced = false
  let updatePending = true
  let lastStep: number | null = null
  let targetZoom = 0
  let flight: { from: number; yaw: number; pitch: number } | null = null
  const target = new Vector3()
  const offset = new Vector3()
  const axis = new Vector3(0, 1, 0)
  const cursor = new Vector2()
  const ray = new Raycaster()
  const groundPlane = new Plane(axis)
  const picked = new Vector3()
  const pointers = new Map<number, [number, number]>()
  let press: { id: number; x: number; y: number } | null = null

  function update() {
    const next = worldScale(zoom)
    if (scale !== next) {
      scale = next
      scaleChange(next)
    }

    const bound = Math.max(zoomLimits.regions + 0.045, zoom)
    const t = Math.max(0, Math.min(1, (1.1 * zoom) / bound))
    const ascent = ease(t)
    const grove = view?.grove ?? 0
    const focus = view?.focus
    const bed = !grove && !focus
    const narrow = ease((0.76 - camera.aspect) / 0.23)
    const tx =
      focus?.x ??
      (bed && view ? clearing.x + (view.close ? 0 : 1.35 - narrow * 0.7) : 0)
    const tz =
      focus?.z ?? (bed && view ? clearing.z - (view.close ? 0 : 0.35) : 0.8)
    const base =
      focus && view
        ? terrainHeight(grove, tx, tz, view.count)
        : view && bed
          ? 0.56
          : 0.08
    const near = focus?.distance ?? (focus ? 6.6 : bed ? 5.65 : 10.8)
    const fit = view && bed ? 1 : 1 + 0.22 * narrow
    target.set(
      tx * (1 - ascent * 0.57),
      base + (focus?.height ?? 0.52) * (1 - ascent) + ascent * 1.5,
      tz + (valleyEnd * 0.22 - tz) * ascent,
    )
    offset.set(
      bed && view ? (-6.98 - tx) * (1 - ascent) : 0.16 * near,
      (focus?.lift ?? (focus?.height ? 1.5 : bed && view ? 1.86 : 1.42)) +
        ascent * 29 +
        pitch * (2.3 + ascent * 8),
      (near * (1 + Math.min(0, zoom) * 1.7) + ascent * 29) * fit,
    )
    offset.y = Math.max(0.95, offset.y)
    offset.applyAxisAngle(axis, yaw + (focus?.angle ?? 0) * (1 - ascent))
    camera.position.copy(target).add(offset)
    camera.lookAt(target)

    const localAnchor = grovePosition(grove)
    const radius = surveyExtent(view?.count ?? 0)
    const survey = ease((zoom - 0.5) / 0.25)
    const climb = ease((zoom - 0.75) / 0.19)
    const portrait = regionalCamera.aspect < 0.78
    const regionalFit = Math.max(1, 0.93 / regionalCamera.aspect)
    const wide = radius * 1.98
    target.set(localAnchor.x * (1 - survey), 0.75, localAnchor.z * (1 - survey))
    offset.set(
      0.17 * (30 + survey * wide),
      (36 + survey * wide + climb * wide * 0.63) * regionalFit,
      (40 + survey * wide * 0.56 + climb * wide * 0.39) * regionalFit,
    )
    offset.applyAxisAngle(axis, yaw)
    regionalCamera.position.copy(target).add(offset)
    regionalCamera.lookAt(target)

    if (view && zoom > 0.37 && !orbit) {
      orbit = makeOrbitArt(draw)
      spaceScene.add(orbit.root)
      orbit.pixelRatio(pixelRate)
    }
    if (zoom > 0.805 && orbit) {
      orbit.prepare(view?.count ?? 0)
      const spaceDistance = ease((zoom - 1.04) / (zoomLimits.far - 1.04))
      const earthApproach = ease((zoom - 0.805) / (zoomLimits.space - 0.805))
      const orbitFit = Math.max(
        1,
        (portrait ? 0.82 : 0.98) / orbitCamera.aspect,
      )
      orbitCamera.position.set(
        0,
        0,
        (107 + earthApproach * 21 + spaceDistance * 85) * orbitFit,
      )
      orbitCamera.lookAt(
        portrait ? 4 * spaceDistance : 16 * spaceDistance,
        portrait ? -11 * spaceDistance : 0,
        0,
      )
      orbit.pose(yaw, pitch, spaceDistance, portrait)
    }
  }

  function invalidate() {
    updatePending = true
    draw()
  }

  function cancelTransition() {
    targetZoom = zoom
    flight = null
    lastStep = null
  }

  function setZoom(value: number, smooth = false) {
    targetZoom = Math.max(-0.19, Math.min(view ? zoomLimits.far : 0.4, value))
    if (!smooth || reduced) {
      zoom = targetZoom
      lastStep = null
    }
    invalidate()
  }

  function advance(now: number) {
    if (zoom !== targetZoom) {
      const elapsed = lastStep === null ? 16.7 : Math.min(34, now - lastStep)
      lastStep = now
      const delta = targetZoom - zoom
      zoom =
        Math.abs(delta) < 0.003
          ? targetZoom
          : zoom + delta * (1 - Math.exp(-elapsed / 78))
      if (flight) {
        const distance = ease((zoom - 0.15) / (flight.from - 0.15))
        yaw = flight.yaw * distance
        pitch = flight.pitch * distance
        if (!distance) flight = null
      }
      updatePending = true
    }
    if (zoom === targetZoom) lastStep = null
    if (!updatePending) return
    updatePending = false
    update()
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
      // Zoom is relative to the two fingers. Moving both fingers also rotates
      // around their midpoint instead of switching to a new camera target.
      yaw -= (next[0] - old[0]) * 0.0035
      pitch = Math.max(
        -0.65,
        Math.min(1.05, pitch + (next[1] - old[1]) * 0.0045),
      )
      setZoom(
        zoom +
          Math.log(Math.max(16, gap(old)) / Math.max(16, gap(next))) * 0.67,
      )
      return
    }
    yaw -= (next[0] - old[0]) * 0.007
    pitch = Math.max(-0.65, Math.min(1.05, pitch + (next[1] - old[1]) * 0.009))
    invalidate()
  }

  function pointerUp(event: PointerEvent) {
    pointers.delete(event.pointerId)
    const clicked = press?.id === event.pointerId && event.type === 'pointerup'
    press = null
    if (!clicked) return
    const current = worldScale(zoom)
    if (!isOrbital(current) && current !== 'Regions') return
    const rect = canvas.getBoundingClientRect()
    cursor.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      ((event.clientY - rect.top) / rect.height) * -2 + 1,
    )
    if (current === 'Regions') {
      if (!view || !actions.grove) return
      ray.setFromCamera(cursor, regionalCamera)
      const point = ray.ray.intersectPlane(groundPlane, picked)
      if (!point) return
      const region = unlockedRegions(view.count).find((item) => {
        const center = mapRegion(item)
        return Math.hypot(center.x - point.x, center.z - point.z) < 7
      })
      if (region) actions.region?.(region.id)
      else {
        const grove = nearestGrove(view.count, point)
        if (grove !== null) actions.grove(grove)
      }
      return
    }
    if (!orbit || !actions.region) return
    ray.setFromCamera(cursor, orbitCamera)
    orbit.sphere.updateWorldMatrix(true, false)
    const uv = ray.intersectObject(orbit.sphere)[0]?.uv
    if (!uv) return
    let nearest: RegionId | null = null
    let distance = 0.022
    for (const marker of orbit.markers) {
      const gap = Math.hypot((uv.x - marker.u) * 1.85, uv.y - marker.v)
      if (gap >= distance) continue
      nearest = marker.id
      distance = gap
    }
    if (nearest) actions.region(nearest)
  }

  function wheel(event: WheelEvent) {
    event.preventDefault()
    const unit =
      event.deltaMode === 0 ? 0.0011 : event.deltaMode === 1 ? 0.031 : 0.18
    nudge(Math.max(-0.23, Math.min(0.23, event.deltaY * unit)))
  }

  function nudge(delta: number) {
    if (flight || delta * (targetZoom - zoom) < 0) cancelTransition()
    setZoom(targetZoom + delta, true)
  }

  function move(action: CameraAction) {
    if (action === 'reset') {
      cancelTransition()
      if (zoom > 0.35 && !reduced) flight = { from: zoom, yaw, pitch }
      else yaw = pitch = 0
      actions.reset?.()
      setZoom(0, true)
    } else if (action === 'closer' || action === 'farther') {
      nudge(action === 'closer' ? -0.18 : 0.18)
    } else {
      if (flight) cancelTransition()
      yaw += action === 'left' ? -0.31 : 0.31
      invalidate()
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
    regionalCamera,
    orbitCamera,
    horizon,
    spaceScene,
    sky,
    farSky,
    fog,
    advance,
    moving: () => zoom !== targetZoom,
    needsLocal: () => zoom < 0.69,
    move,
    setView(next: ForestView | null, changedPlace: boolean) {
      view = next
      const coastal = [103, 131].includes(next?.grove ?? 0)
      const grassland = (next?.grove ?? 0) >= 207 && (next?.grove ?? 0) <= 244
      groundPaint.color.setHex(
        coastal ? 0x638e9a : grassland ? 0x9c9b58 : 0x779052,
      )
      hills.forEach((hill, i) => {
        hill.visible = !coastal || i % 3 === 0
      })
      if (changedPlace) {
        const canDescend = Boolean(
          next && !next.overview && zoom > 0.59 && !reduced,
        )
        const reset = flight && targetZoom === 0 ? flight : null
        cancelTransition()
        if (canDescend) {
          flight = reset
          setZoom(0, true)
          return
        }
        yaw = 0
        pitch = 0
        zoom = next?.overview ? 0.75 : 0
        targetZoom = zoom
      }
      invalidate()
    },
    resize(aspect: number) {
      for (const lens of [camera, regionalCamera, orbitCamera])
        lens.aspect = aspect
      camera.fov = 49 + 11 * ease((0.74 - aspect) / 0.22)
      regionalCamera.fov = 48 + 5 * ease((0.74 - aspect) / 0.22)
      orbitCamera.fov = 45 + 8 * ease((0.88 - aspect) / 0.25)
      for (const lens of [camera, regionalCamera, orbitCamera])
        lens.updateProjectionMatrix()
      invalidate()
    },
    scale: () => worldScale(zoom),
    layers() {
      if (reduced) {
        return {
          regions: zoom >= zoomLimits.regions ? 1 : 0,
          space: zoom >= zoomLimits.orbit ? 1 : 0,
        }
      }
      return {
        regions: ease((zoom - 0.505) / (0.61 - 0.505)),
        space: ease((zoom - 0.81) / (0.925 - 0.81)),
      }
    },
    curvature: () => ease((zoom - 0.75) / 0.16),
    animate(time: number) {
      if (zoom < 0.61)
        for (const cloud of clouds) {
          cloud.position.x =
            cloud.userData.startX +
            Math.sin(time * 0.043 + cloud.position.z * 0.07) * 3.2
        }
      if (zoom > 0.81) orbit?.animate(time)
    },
    pixels(value: number) {
      pixelRate = value
      orbit?.pixelRatio(value)
    },
    reduceMotion(value: boolean) {
      if (reduced === value) return
      reduced = value
      if (reduced && zoom !== targetZoom) {
        const destination = targetZoom
        if (flight) {
          yaw = 0
          pitch = 0
        }
        cancelTransition()
        setZoom(destination)
      }
      invalidate()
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
      orbit?.dispose()
      ;[ridgeShape, groundShape, groundPaint, ...hillPaint, cloudPaint].forEach(
        (resource) => resource.dispose(),
      )
    },
  }
}
