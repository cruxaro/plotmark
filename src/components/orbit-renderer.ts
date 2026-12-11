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
  ease,
  mapRegion,
  overviewExtent,
  overviewTrees,
  territoryEdge,
  waterMargin,
  worldElevation,
  type MapPoint,
} from '../landscape'
import { unlockedRegions, type RegionId } from '../regions'

const mapSpanX = 1760
const mapSpanZ = 960
const mapEast = 0.75
const mapNorth = 0.5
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

function rockTexture() {
  const { image, texture } = ink()
  image.width = 1024
  image.height = 512
  const brush = image.getContext('2d')!
  const pixels = brush.createImageData(image.width, image.height)
  const craters = Array.from({ length: 35 }, (_, i) => [
    scatter(i + 733),
    scatter(i + 812),
    0.007 + scatter(i + 193) ** 2 * 0.063,
  ])
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const u = x / image.width
      const v = y / image.height
      const phase =
        Math.sin(u * 24 + Math.sin(v * 16)) +
        Math.sin(v * 29 - u * 36) * 0.85 +
        Math.sin(u * 81 + v * 57) * 0.32
      let shade = 148 + phase * 10 + scatter(x + y * image.width) * 21
      for (const [cx, cy, r] of craters) {
        const dx = u - cx
        const dy = (v - cy) * 0.68
        if (Math.abs(dx) > r * 1.3 || Math.abs(dy) > r * 1.3) continue
        const d = Math.hypot(dx, dy) / r
        shade +=
          ((dx * -17 + dy * 13) / r) * Math.exp(-(((d - 0.86) * 5.7) ** 2))
        shade -= (1 - ease(d)) * 27
      }
      const offset = (y * image.width + x) * 4
      pixels.data[offset] = shade
      pixels.data[offset + 1] = shade * 0.99
      pixels.data[offset + 2] = shade * 0.96
      pixels.data[offset + 3] = 255
    }
  }
  brush.putImageData(pixels, 0, 0)
  texture.needsUpdate = true
  return texture
}

function cloudsTexture() {
  const { image, texture } = ink()
  image.width = 1536
  image.height = 768
  const brush = image.getContext('2d')!
  const field = brush.createImageData(image.width, image.height)
  for (let y = 0; y < image.height; y++) {
    const lat = (y / image.height - 0.5) * Math.PI
    for (let x = 0; x < image.width; x++) {
      const angle = (x / image.width) * Math.PI * 2
      const phase = lat * 12 + 1.6 * Math.sin(angle * 3 + lat * 6)
      const wind = Math.cos(phase - 0.8 * Math.sin(lat * 7 + angle * 5))
      const breakup =
        0.4 * Math.sin(angle * 9 + lat * 21) +
        0.22 * Math.cos(angle * 26 - lat * 37) +
        0.1 * Math.sin(angle * 51 + lat * 76)
      const offset = (y * image.width + x) * 4
      field.data[offset] = 240
      field.data[offset + 1] = 245
      field.data[offset + 2] = 241
      field.data[offset + 3] =
        139 * ease((wind + breakup - 0.76) * 1.7) * Math.cos(lat * 0.9)
    }
  }
  brush.putImageData(field, 0, 0)
  texture.needsUpdate = true
  return texture
}

function paintGeography() {
  // Sample the same relief and water margins as the terrain mesh into the planet's map.
  const base = document.createElement('canvas')
  base.width = 1280
  base.height = 640
  const brush = base.getContext('2d')!
  const pixels = brush.createImageData(base.width, base.height)
  const tint = new Color()
  const ice = new Color(0xe1e6e3)
  const shallows = new Color(0x7da8a7)
  const rye = new Color(0xadb487)
  const ridge = new Color(0xa6aca3)
  const grass = new Color(0x78986a)
  const marsh = new Color(0x8da78b)
  for (let row = 0; row < base.height; row++) {
    const v = row / base.height
    const z = (v - 0.5) * mapSpanZ
    for (let col = 0; col < base.width; col++) {
      const u = col / base.width
      const x = (u - mapEast) * mapSpanX
      const edge =
        Math.hypot((x + 80) * 0.82, z * 1.06) -
        (356 + 21 * Math.sin(z / 64) + 25 * Math.sin(x / 56 + z / 37))
      const archipelago =
        Math.hypot((x + 586) * 0.79, (z + 81) * 1.25) -
        185 -
        Math.sin(z * 0.054) * 14
      const tinting =
        0.96 +
        0.049 * Math.sin(x / 14 + z / 22) +
        0.041 * Math.cos(z / 31 - x / 16)
      if (edge < 0) {
        const shore = waterMargin(x, z)
        const height = worldElevation(x, z)
        if (shore >= 0) {
          const grain =
            0.5 +
            0.22 * Math.sin(x / 19 + z / 34 + Math.sin(z / 41) * 2) +
            0.17 * Math.cos(x / 47 - z / 61) +
            0.11 * Math.cos((x + z) / 13)
          tint
            .copy(grass)
            .lerp(rye, ease(grain) * 0.51 + ease((z - 106) / 186) * 0.25)
          tint.lerp(marsh, (1 - ease(shore / 13)) * 0.34)
          tint
            .lerp(ridge, ease((height - 9) / 18) * 0.74)
            .multiplyScalar(tinting * (1 + height * 0.004))
        } else {
          tint.setHex(0x306c8c).lerp(shallows, 0.63 * (1 - ease(-shore / 16)))
        }
      } else if (archipelago < 0) {
        tint.setHex(z > 65 ? 0x9da075 : 0x728e68).multiplyScalar(tinting)
      } else {
        tint.setHex(0x285880).multiplyScalar(tinting)
      }
      const polar = ease((Math.abs(v - 0.5) - 0.416) * 14)
      const color = tint.lerp(ice, polar * 0.93).convertLinearToSRGB()
      const offset = (row * base.width + col) * 4
      pixels.data[offset] = color.r * 255
      pixels.data[offset + 1] = color.g * 255
      pixels.data[offset + 2] = color.b * 255
      pixels.data[offset + 3] = 255
    }
  }
  brush.putImageData(pixels, 0, 0)
  return base
}

export function makeOrbitArt() {
  const root = new Group()
  const earth = new Group()
  const sky = new Group()
  root.add(sky, earth)
  const map = ink()
  map.image.width = 3072
  map.image.height = 1536
  let geography: HTMLCanvasElement | null = null
  let recorded = -1
  const markers: { u: number; v: number; id: RegionId }[] = []
  const sphere = new SphereGeometry(1, 112, 72)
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
  const cloudTile = cloudsTexture()
  const cloudMaterial = new ShaderMaterial({
    vertexShader,
    transparent: true,
    depthWrite: false,
    uniforms: { tile: { value: cloudTile }, sun: { value: sun } },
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

  const lunarTile = rockTexture()
  const moonMaterial = globeSurface.clone()
  moonMaterial.uniforms.tile.value = lunarTile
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
    geography ??= paintGeography()
    recorded = count
    const brush = map.image.getContext('2d')!
    const width = map.image.width
    const height = map.image.height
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
        0.85 + point.size * 0.61,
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
        region.id === 'trailhead' ? 6.9 : 5.4,
        0,
        Math.PI * 2,
      )
      brush.strokeStyle = '#385349'
      brush.lineWidth = 2
      brush.stroke()
      brush.fillStyle = '#ffedaa'
      brush.fill()
    }
    map.texture.needsUpdate = true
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
      globeSurface.dispose()
      atmosphereMaterial.dispose()
      cloudMaterial.dispose()
      starField.dispose()
      starPaint.dispose()
      sphere.dispose()
      cloudTile.dispose()
      lunarTile.dispose()
      moonMaterial.dispose()
      map.texture.dispose()
      for (const material of remoteMaterials) {
        material.uniforms.tile.value.dispose()
        material.dispose()
      }
    },
  }
}
