import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  Points,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { scatter } from '../forest'
import {
  mapRegion,
  overviewExtent,
  overviewTrees,
  territoryEdge,
  type MapPoint,
} from '../landscape'
import { unlockedRegions, type RegionId } from '../regions'

import {
  mapSpanX,
  mapSpanZ,
  mapEast,
  mapNorth,
  paintOrbitTile,
  type OrbitTile,
} from './orbit-textures'

const planetRadius = 37
const sun = new Vector3(-0.52, 0.48, 0.6).normalize()
const vertexShader = `
  varying vec3 normalAt;
  varying vec3 positionAt;
  varying vec2 textureAt;
  void main() {
    vec4 surface = modelMatrix * vec4(position, 1.);
    positionAt = surface.xyz;
    normalAt = normalize(mat3(modelMatrix) * normal);
    textureAt = uv;
    gl_Position = projectionMatrix * viewMatrix * surface;
  }`

function project({ x, z }: MapPoint) {
  return { u: mapEast + x / mapSpanX, v: mapNorth - z / mapSpanZ }
}

function ink() {
  const image = document.createElement('canvas')
  const texture = new CanvasTexture(image)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return { image, texture }
}

function writeTile(
  image: HTMLCanvasElement,
  width: number,
  height: number,
  pixels: Uint8ClampedArray<ArrayBuffer>,
) {
  image.width = width
  image.height = height
  image
    .getContext('2d')!
    .putImageData(new ImageData(pixels, width, height), 0, 0)
}

export function makeOrbitArt(onChange: () => void) {
  const root = new Group()
  const earth = new Group()
  const sky = new Group()
  root.add(sky, earth)
  const map = ink()
  map.image.width = 2048
  map.image.height = 1024
  const geography = document.createElement('canvas')
  writeTile(geography, 192, 96, paintOrbitTile.geography(192, 96))
  let recorded = -1
  const markers: { u: number; v: number; id: RegionId }[] = []
  const sphere = new SphereGeometry(1, 88, 56)
  const atmosphereTint = new Color(0x62b9ef)
  const globeSurface = new ShaderMaterial({
    vertexShader,
    uniforms: {
      sun: { value: sun },
      tile: { value: map.texture },
      edge: { value: atmosphereTint },
      haze: { value: 1 },
    },
    fragmentShader: `
      uniform vec3 sun;
      uniform vec3 edge;
      uniform sampler2D tile;
      uniform float haze;
      varying vec3 positionAt;
      varying vec3 normalAt;
      varying vec2 textureAt;
      void main() {
        vec3 normal = normalize(normalAt);
        float light = dot(normal,sun);
        float facing = max(0.0,dot(normal,normalize(cameraPosition-positionAt)));
        float day = smoothstep(-.15,.63,light);
        vec3 floorColor = texture2D(tile,textureAt).rgb;
        vec3 shade = floorColor * (.12 + day * .92);
        shade += edge * pow(1.0-facing,3.2) * (.075 + day*.32) * haze;
        gl_FragColor = vec4(shade,1.);
        #include <colorspace_fragment>
      }`,
  })
  const planet = new Mesh(sphere, globeSurface)
  planet.scale.setScalar(planetRadius)
  earth.add(planet)

  const atmosphereMaterial = new ShaderMaterial({
    vertexShader,
    uniforms: { sun: { value: sun }, tint: { value: atmosphereTint } },
    side: BackSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fragmentShader: `
      uniform vec3 sun;
      uniform vec3 tint;
      varying vec3 normalAt;
      varying vec3 positionAt;
      void main() {
        vec3 normal = normalize(normalAt);
        float limb = 1.0 - abs(dot(normal, normalize(cameraPosition-positionAt)));
        float light = max(.06, smoothstep(-.36,.7,dot(normal,sun)));
        gl_FragColor = vec4(tint, pow(limb,4.3)*light*.63);
        #include <colorspace_fragment>
      }`,
  })
  const atmosphere = new Mesh(sphere, atmosphereMaterial)
  atmosphere.scale.setScalar(planetRadius * 1.037)
  earth.add(atmosphere)
  const cloudTile = ink()
  writeTile(cloudTile.image, 192, 96, paintOrbitTile.clouds(192, 96))
  const cloudMaterial = new ShaderMaterial({
    vertexShader,
    transparent: true,
    depthWrite: false,
    uniforms: { tile: { value: cloudTile.texture }, sun: { value: sun } },
    fragmentShader: `
      uniform vec3 sun;
      uniform sampler2D tile;
      varying vec3 normalAt;
      varying vec3 positionAt;
      varying vec2 textureAt;
      void main() {
        vec4 cloud = texture2D(tile,textureAt);
        float light = smoothstep(-.23,.72,dot(normalize(normalAt),sun));
        float soft = smoothstep(.0,.19,dot(normalize(normalAt),normalize(cameraPosition-positionAt)));
        gl_FragColor = vec4(cloud.rgb * (.20 + .83 * light), cloud.a * (.15 + .85*light)*soft);
        #include <colorspace_fragment>
      }`,
  })
  const clouds = new Mesh(sphere, cloudMaterial)
  clouds.scale.setScalar(planetRadius * 1.012)
  earth.add(clouds)

  const lunarTile = ink()
  writeTile(lunarTile.image, 96, 48, paintOrbitTile.moon(96, 48))
  const moonMaterial = globeSurface.clone()
  moonMaterial.uniforms.tile.value = lunarTile.texture
  moonMaterial.uniforms.haze.value = 0
  const moon = new Mesh(sphere, moonMaterial)
  moon.scale.setScalar(9)
  moon.rotation.set(-0.16, 0.9, 0.23)
  sky.add(moon)

  const starField = new BufferGeometry()
  const locations: number[] = []
  const amounts: number[] = []
  for (let star = 0; star < 1120; star++) {
    const z = -250 - scatter(star + 943) * 470
    const spread = Math.abs(z) + 230
    locations.push(
      (scatter(star * 11 + 127) - 0.5) * spread * 2.17,
      (scatter(star * 7 + 371) - 0.5) * spread * 1.56,
      z,
    )
    amounts.push(0.17 + 0.83 * scatter(star + 323) ** 3.1)
  }
  starField.setAttribute('position', new Float32BufferAttribute(locations, 3))
  starField.setAttribute('light', new Float32BufferAttribute(amounts, 1))
  const starPaint = new ShaderMaterial({
    uniforms: { strength: { value: 1 }, density: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute float light;
      varying float luminous;
      uniform float density;
      void main() {
        luminous = light;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_PointSize = (1.05 + 1.8 * light) * density;
      }`,
    fragmentShader: `
      uniform float strength;
      varying float luminous;
      void main() {
        float ray = length(gl_PointCoord-.5);
        float glow = (1.0 - smoothstep(.05,.49,ray)) * strength * luminous;
        vec3 color = mix(vec3(.64,.79,1.),vec3(1.,.83,.62),fract(luminous*6.3));
        gl_FragColor = vec4(color,glow*.79);
        #include <colorspace_fragment>
      }`,
  })
  const stars = new Points(starField, starPaint)
  stars.frustumCulled = false
  stars.renderOrder = -1
  sky.add(stars)

  const remoteMaterials = [0xb28364, 0x7795ae].map((color) => {
    const material = globeSurface.clone()
    const texture = ink()
    texture.image.width = 16
    texture.image.height = 16
    const brush = texture.image.getContext('2d')!
    for (let row = 0; row < 16; row++) {
      brush.fillStyle = new Color(color)
        .multiplyScalar(0.78 + scatter(row + color) * 0.2)
        .getStyle()
      brush.fillRect(0, row, 16, 1)
    }
    texture.texture.needsUpdate = true
    material.uniforms.tile.value = texture.texture
    material.uniforms.haze.value = 0.12
    return material
  })
  const remotes = remoteMaterials.map((source, index) => {
    const body = new Mesh(sphere, source)
    body.scale.setScalar(index ? 6.2 : 8.5)
    body.position.set(index ? -100 : 148, index ? 55 : 83, index ? -147 : -202)
    sky.add(body)
    return body
  })

  function prepare(count: number) {
    if (count === recorded) return
    recorded = count
    const brush = map.image.getContext('2d')!
    const width = map.image.width
    const height = map.image.height
    const unit = width / 3072
    brush.drawImage(geography, 0, 0, width, height)
    const edge = overviewExtent(count)
    if (edge) {
      brush.fillStyle = '#c2cf821f'
      brush.beginPath()
      for (let i = 0; i <= 108; i++) {
        const angle = (i / 108) * Math.PI * 2
        const radius = territoryEdge(count, angle)
        const { u, v } = project({
          x: Math.cos(angle) * radius,
          z: Math.sin(angle) * radius,
        })
        if (i === 0) brush.moveTo(u * width, (1 - v) * height)
        else brush.lineTo(u * width, (1 - v) * height)
      }
      brush.closePath()
      brush.fill()
    }
    for (const point of overviewTrees(count)) {
      const { u, v } = project(point)
      brush.fillStyle = ['#315c4e', '#557c53', '#647f4d'][point.slot % 3]
      brush.beginPath()
      brush.arc(
        u * width,
        (1 - v) * height,
        (0.85 + point.size * 0.61) * unit,
        0,
        Math.PI * 2,
      )
      brush.fill()
    }
    markers.length = 0
    for (const region of unlockedRegions(count)) {
      const { u, v } = project(mapRegion(region))
      markers.push({ u, v, id: region.id })
      brush.beginPath()
      brush.arc(
        u * width,
        (1 - v) * height,
        (region.id === 'trailhead' ? 6.9 : 5.4) * unit,
        0,
        Math.PI * 2,
      )
      brush.strokeStyle = '#385349'
      brush.lineWidth = 2 * unit
      brush.stroke()
      brush.fillStyle = '#ffedaa'
      brush.fill()
    }
    map.texture.needsUpdate = true
  }

  let worker: Worker | undefined
  try {
    const painter = new Worker(
      new URL('./orbit-textures.worker.ts', import.meta.url),
      { type: 'module' },
    )
    worker = painter
    painter.onmessage = (
      event: MessageEvent<{
        tile: OrbitTile
        width: number
        height: number
        pixels: Uint8ClampedArray<ArrayBuffer>
      }>,
    ) => {
      const { tile, width, height, pixels } = event.data
      if (tile === 'geography') {
        writeTile(geography, width, height, pixels)
        if (recorded >= 0) {
          const count = recorded
          recorded = -1
          prepare(count)
        }
      } else {
        const target = tile === 'clouds' ? cloudTile : lunarTile
        writeTile(target.image, width, height, pixels)
        target.texture.needsUpdate = true
        if (tile === 'moon') painter.terminate()
      }
      onChange()
    }
    painter.onerror = () => painter.terminate()
  } catch {
    // Keep the coarse tiles when workers are unavailable.
  }

  return {
    root,
    sphere: planet,
    markers,
    prepare,
    pose(yaw: number, pitch: number, distance: number, portrait: boolean) {
      earth.rotation.set(0.1 + pitch * 0.54, Math.PI + yaw, 0.07)
      stars.position.set(Math.sin(yaw * 0.12) * -7, pitch * -4, 0)
      moon.position.set(portrait ? 37 : 77, portrait ? -49 : -21, -25)
      moon.visible = distance > 0.05
      remotes.forEach((body, index) => {
        body.position.x = index ? (portrait ? -84 : -100) : portrait ? 102 : 148
        body.visible = distance > 0.42
      })
      starPaint.uniforms.strength.value = 0.29 + distance * 0.71
    },
    animate(time: number) {
      clouds.rotation.y = time * 0.016
    },
    pixelRatio(value: number) {
      starPaint.uniforms.density.value = value
    },
    dispose() {
      worker?.terminate()
      globeSurface.dispose()
      atmosphereMaterial.dispose()
      cloudMaterial.dispose()
      starField.dispose()
      starPaint.dispose()
      sphere.dispose()
      cloudTile.texture.dispose()
      lunarTile.texture.dispose()
      moonMaterial.dispose()
      map.texture.dispose()
      for (const material of remoteMaterials) {
        material.uniforms.tile.value.dispose()
        material.dispose()
      }
    },
  }
}
