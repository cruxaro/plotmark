import { Color } from 'three'
import { scatter } from '../forest'
import { ease, waterMargin, worldElevation } from '../landscape'

export const mapSpanX = 1760
export const mapSpanZ = 960
export const mapEast = 0.75
export const mapNorth = 0.5

function rockPixels(width: number, height: number) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  const craters = Array.from({ length: 35 }, (_, i) => [
    scatter(i + 733),
    scatter(i + 812),
    0.007 + scatter(i + 193) ** 2 * 0.063,
  ])
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width
      const v = y / height
      const phase =
        Math.sin(u * 24 + Math.sin(v * 16)) +
        Math.sin(v * 29 - u * 36) * 0.85 +
        Math.sin(u * 81 + v * 57) * 0.32
      let shade = 148 + phase * 10 + scatter(x + y * width) * 21
      for (const [cx, cy, r] of craters) {
        const dx = u - cx
        const dy = (v - cy) * 0.68
        if (Math.abs(dx) > r * 1.3 || Math.abs(dy) > r * 1.3) continue
        const d = Math.hypot(dx, dy) / r
        shade +=
          ((dx * -17 + dy * 13) / r) * Math.exp(-(((d - 0.86) * 5.7) ** 2))
        shade -= (1 - ease(d)) * 27
      }
      const offset = (y * width + x) * 4
      pixels[offset] = shade
      pixels[offset + 1] = shade * 0.99
      pixels[offset + 2] = shade * 0.96
      pixels[offset + 3] = 255
    }
  }
  return pixels
}

function cloudPixels(width: number, height: number) {
  const field = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI
    for (let x = 0; x < width; x++) {
      const angle = (x / width) * Math.PI * 2
      const phase = lat * 12 + 1.6 * Math.sin(angle * 3 + lat * 6)
      const wind = Math.cos(phase - 0.8 * Math.sin(lat * 7 + angle * 5))
      const breakup =
        0.4 * Math.sin(angle * 9 + lat * 21) +
        0.22 * Math.cos(angle * 26 - lat * 37) +
        0.1 * Math.sin(angle * 51 + lat * 76)
      const offset = (y * width + x) * 4
      field[offset] = 240
      field[offset + 1] = 245
      field[offset + 2] = 241
      field[offset + 3] =
        139 * ease((wind + breakup - 0.76) * 1.7) * Math.cos(lat * 0.9)
    }
  }
  return field
}

function geographyPixels(width: number, height: number) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  const tint = new Color()
  const ice = new Color(0xe1e6e3)
  const shallows = new Color(0x7da8a7)
  const rye = new Color(0xadb487)
  const ridge = new Color(0xa6aca3)
  const grass = new Color(0x78986a)
  const marsh = new Color(0x8da78b)
  for (let row = 0; row < height; row++) {
    const v = row / height
    const z = (v - 0.5) * mapSpanZ
    for (let col = 0; col < width; col++) {
      const u = col / width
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
      const offset = (row * width + col) * 4
      pixels[offset] = color.r * 255
      pixels[offset + 1] = color.g * 255
      pixels[offset + 2] = color.b * 255
      pixels[offset + 3] = 255
    }
  }
  return pixels
}

export type OrbitTile = 'geography' | 'clouds' | 'moon'

export const paintOrbitTile = {
  geography: geographyPixels,
  clouds: cloudPixels,
  moon: rockPixels,
}
