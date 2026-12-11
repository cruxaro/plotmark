import {
  BoxGeometry,
  BufferGeometry,
  PlaneGeometry,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  ShaderMaterial,
} from 'three'
import { scatter } from '../forest'
import {
  groundColor,
  mapRegion,
  mapSite,
  overviewExtent,
  overviewHeight,
  overviewTrees,
  seaLevel,
  territoryDistance,
  territoryEdge,
  worldRiver,
  worldRiverWidth,
  type MapPoint,
} from '../landscape'
import { unlockedRegions } from '../regions'
import { worldDiscoveries } from '../world-progress'

const radians = Math.PI * 2

function terrainGeometry(count: number) {
  const radius = overviewExtent(count)
  const slices = 168
  const rings = Math.max(11, Math.min(75, Math.ceil(radius / 3.4)))
  const vertices: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const brush = new Color()
  function vertex(x: number, z: number, index: number) {
    const height = overviewHeight(x, z, count)
    vertices.push(x, height, z)
    const edge = territoryDistance(x, z) / radius
    brush.setHex(groundColor(x, z, height))
    brush.multiplyScalar(0.92 + scatter(index + 971) * 0.15)
    brush.lerp(new Color(0xa4baae), Math.max(0, (edge - 0.83) * 0.64))
    colors.push(brush.r, brush.g, brush.b)
  }
  vertex(0, 0, 0)
  for (let row = 1; row <= rings; row++) {
    for (let slice = 0; slice < slices; slice++) {
      const angle = (slice / slices) * radians
      const distance = (territoryEdge(count, angle) * row) / rings
      const a = 1 + (row - 1) * slices + slice
      const b = 1 + (row - 1) * slices + ((slice + 1) % slices)
      vertex(Math.cos(angle) * distance, Math.sin(angle) * distance, a)
      if (row === 1) indices.push(0, b, a)
      else indices.push(a - slices, b, a, a - slices, b - slices, b)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function makeOverviewArt() {
  const root = new Group()
  const canopy = new IcosahedronGeometry(1, 0)
  const needle = new ConeGeometry(1, 1, 5)
  const timber = new BoxGeometry(1, 1, 1)
  const surface = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 1,
  })
  const plants = new MeshStandardMaterial({ flatShading: true, roughness: 1 })
  const roads = new MeshStandardMaterial({ color: 0xb7ab83, roughness: 1 })
  const beds = new MeshStandardMaterial({ color: 0x76513b, roughness: 1 })
  const limestone = new MeshStandardMaterial({ color: 0xcdbb96, roughness: 1 })
  const indicator = new MeshStandardMaterial({
    color: 0xf7e6a9,
    emissive: 0x584b2d,
    roughness: 0.6,
  })
  const waterGeometry = new PlaneGeometry(3200, 3200, 68, 68)
  const waterSurface = new ShaderMaterial({
    uniforms: {
      blue: { value: new Color(0x4a889c) },
      aqua: { value: new Color(0x8db8ba) },
      foam: { value: new Color(0xb1cecb) },
      mist: { value: new Color(0xafc5bb) },
      rim: { value: 23 },
      curvature: { value: 0 },
    },
    vertexShader: `
      varying vec2 location;
      uniform float rim;
      uniform float curvature;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        location = world.xz;
        world.y -= pow(max(0.0, length(location) - rim), 2.0) * .00087 * curvature;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 blue;
      uniform vec3 aqua;
      uniform vec3 foam;
      uniform vec3 mist;
      uniform float rim;
      varying vec2 location;
      void main() {
        float wave = sin(location.y * 1.6 + sin(location.x * .17) * 2.1)
          * sin(location.x * .35 - location.y * .06);
        float distanceFromCenter = length(location);
        float z = location.y;
        float coast = 101.0 + 18.0*cos(z/39.0+.74) + 12.0*sin(z/27.0) - max(z,0.)*.10 - 18.0*exp(-pow((z-86.0)/17.32,2.0));
        float earned = 1.0-smoothstep(rim*.82,rim*1.36,distanceFromCenter);
        float ocean = smoothstep(coast-2.,coast+34.,location.x);
        vec3 color = mix(mist,aqua,earned);
        color = mix(color,blue,ocean * smoothstep(.45,1.0,earned+.23));
        color = mix(color, foam, smoothstep(.87, .99, wave) * .075 * (earned*.7+ocean*.3));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const water = new Mesh(waterGeometry, waterSurface)
  water.rotation.x = -Math.PI / 2
  water.position.y = seaLevel
  const geometries: BufferGeometry[] = []
  const populations: InstancedMesh[] = []
  const transform = new Object3D()
  const tint = new Color()

  function clear() {
    geometries.splice(0).forEach((geometry) => geometry.dispose())
    populations.splice(0).forEach((mesh) => mesh.dispose())
    root.clear()
  }

  function place(count: number) {
    clear()
    const extent = overviewExtent(count)
    if (!extent) return
    const y = (x: number, z: number) => overviewHeight(x, z, count)
    waterSurface.uniforms.rim.value = extent
    const geometry = terrainGeometry(count)
    geometries.push(geometry)
    root.add(water, new Mesh(geometry, surface))

    // Trails stay in the same geographic positions as more land is revealed.
    const pathVertices: number[] = []
    function path(
      samples: number,
      sample: (t: number) => MapPoint,
      width: number,
    ) {
      for (let step = 0; step < samples; step++) {
        const a = sample(step / samples)
        const b = sample((step + 1) / samples)
        if (
          [a, b].some(
            ({ x, z }) =>
              territoryDistance(x, z) > extent - 3 || y(x, z) < seaLevel + 0.13,
          )
        )
          continue
        const length = Math.hypot(b.x - a.x, b.z - a.z)
        if (!length) continue
        const sx = ((b.z - a.z) * width) / length
        const sz = ((a.x - b.x) * width) / length
        const corner = (p: MapPoint, side: number) => {
          const x = p.x + sx * side
          const z = p.z + sz * side
          return [x, y(x, z) + 0.16, z]
        }
        const [al, ar, bl, br] = [
          corner(a, -1),
          corner(a, 1),
          corner(b, -1),
          corner(b, 1),
        ]
        pathVertices.push(...al, ...bl, ...ar, ...ar, ...bl, ...br)
      }
    }
    path(
      134,
      (t) => {
        const z = -122 + t * 274
        return {
          x: worldRiver(z) - worldRiverWidth(z) - 4.4 + Math.sin(z / 12) * 1.4,
          z,
        }
      },
      0.48,
    )
    path(
      84,
      (t) => ({
        x: -87 + t * 87,
        z: -51 + t * 52 + Math.sin(t * Math.PI * 2.4) * 4,
      }),
      0.51,
    )
    if (pathVertices.length) {
      const trail = new BufferGeometry()
      trail.setAttribute(
        'position',
        new Float32BufferAttribute(pathVertices, 3),
      )
      trail.computeVertexNormals()
      geometries.push(trail)
      root.add(new Mesh(trail, roads))
    }

    const crowns = overviewTrees(count)
    const conifer = (species: string) =>
      ['Pine', 'Fir', 'Cedar', 'Yew'].includes(species)
    for (const [shape, conform] of [
      [needle, true],
      [canopy, false],
    ] as const) {
      const grove = crowns.filter(({ species }) => conifer(species) === conform)
      if (!grove.length) continue
      const mesh = new InstancedMesh(shape, plants, grove.length)
      grove.forEach((tree, index) => {
        const { x, z, size, species, slot } = tree
        const crown =
          size *
          (tree.grove === 0
            ? 0.93
            : 0.91 + scatter(tree.grove * 7 + slot) * 0.29)
        const height =
          crown * (conform ? 3.55 : species === 'Birch' ? 2.25 : 1.62)
        transform.position.set(
          x,
          Math.max(seaLevel + 0.14, y(x, z)) + height * (conform ? 0.51 : 0.72),
          z,
        )
        transform.rotation.set(0, slot * 2.13, ((slot % 3) - 1) * 0.07)
        transform.scale.set(
          crown * (conform ? 0.78 : 1.15),
          height,
          crown * 0.91,
        )
        transform.updateMatrix()
        mesh.setMatrixAt(index, transform.matrix)
        const color =
          species === 'Birch' || species === 'Alder'
            ? 0xb2a45f
            : species === 'Willow'
              ? 0x778c50
              : conform
                ? 0x426f54
                : 0x638652
        mesh.setColorAt(
          index,
          tint
            .setHex(color)
            .multiplyScalar(0.84 + scatter(slot + tree.grove * 19) * 0.29),
        )
      })
      populations.push(mesh)
      root.add(mesh)
    }

    function structure(
      at: MapPoint,
      material: MeshStandardMaterial,
      sx: number,
      sy: number,
      sz: number,
      above = 0,
    ) {
      const mesh = new Mesh(timber, material)
      mesh.scale.set(sx, sy, sz)
      mesh.position.set(
        at.x,
        Math.max(seaLevel + 0.14, y(at.x, at.z)) + sy * 0.51 + above,
        at.z,
      )
      root.add(mesh)
      return mesh
    }

    structure({ x: 0, z: 0 }, beds, 4.7, 0.72, 3.25)
    for (const site of worldDiscoveries) {
      if (site.at > count || 'animal' in site) continue
      const point = mapSite(site)
      if (
        site.id === 'field' ||
        site.id === 'orchard' ||
        site.id === 'tractor'
      ) {
        for (let row = -3; row <= 3; row++)
          structure(
            { x: point.x + row * 0.83, z: point.z },
            site.id === 'orchard' ? plants : beds,
            0.37,
            0.24,
            3.4,
          )
      } else if (site.id !== 'stone-crossing') {
        structure(point, limestone, 2.7, 1.12, 2.05)
        structure(point, beds, 2.92, 0.37, 2.27, 1.02)
      }
    }

    for (const region of unlockedRegions(count)) {
      const point = mapRegion(region)
      const base = Math.max(0.17, y(point.x, point.z))
      const trailhead = region.id === 'trailhead'
      const marker = new Mesh(canopy, indicator)
      marker.position.set(point.x, base + (trailhead ? 4.4 : 3.1), point.z)
      marker.scale.setScalar(trailhead ? 1.65 : 0.9)
      root.add(marker)
      structure(point, limestone, 0.19, trailhead ? 3.85 : 2.65, 0.19)
    }
  }

  return {
    root,
    place,
    curvature(value: number) {
      waterSurface.uniforms.curvature.value = value
    },
    dispose() {
      clear()
      ;[
        canopy,
        needle,
        timber,
        waterGeometry,
        waterSurface,
        surface,
        plants,
        roads,
        beds,
        limestone,
        indicator,
      ].forEach((resource) => resource.dispose())
    },
  }
}
