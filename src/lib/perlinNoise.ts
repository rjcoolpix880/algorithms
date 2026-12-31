import type { Simulation } from './simulation.ts'

export type NoiseConfig = {
  size: number
  /** Squares between arrows. */
  spacing: number
  /** Copies added together, each twice as fine as the last. */
  layers: number
  /** How much each finer layer counts, as a percent of the one before. */
  roughness: number
  seed: number
}

/** The same whole numbers always give the same value from 0 to 1. */
function scramble(x: number, y: number, layer: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(layer + 1, 1274126177) ^ Math.imul(seed, 1103515245)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = Math.imul(h ^ (h >>> 16), 2246822519)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}
/** Eases in and out, so no seams show at the arrows. */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

export class PerlinNoise implements Simulation {
  readonly config: NoiseConfig
  readonly finished = false
  time = 0

  constructor(config: NoiseConfig) {
    this.config = config
  }
  /** Turns every arrow a little, each at its own pace. */
  step() {
    this.time++
  }

  /** Direction of the arrow at a corner, in radians. */
  arrow(x: number, y: number, layer = 0) {
    const { seed } = this.config
    const spin = scramble(x, y, layer + 50, seed) * 2 - 1
    return (scramble(x, y, layer, seed) + spin * this.time * 0.006) * Math.PI * 2
  }

  /** The whole grid, from 0 to 1. */
  field() {
    const { size, spacing, layers, roughness } = this.config
    const out = new Float32Array(size * size)
    let total = 0
    for (let layer = 0; layer < layers; layer++) {
      const weight = (roughness / 100) ** layer
      total += weight ** 2
      const gap = spacing / 2 ** layer
      const across = Math.floor(size / gap) + 2
      const cos = new Float32Array(across * across)
      const sin = new Float32Array(across * across)
      for (let y = 0; y < across; y++)
        for (let x = 0; x < across; x++) {
          const angle = this.arrow(x, y, layer)
          cos[y * across + x] = Math.cos(angle)
          sin[y * across + x] = Math.sin(angle)
        }
      for (let y = 0, i = 0; y < size; y++) {
        const v = (y + 0.5) / gap
        const cy = Math.floor(v)
        const fy = v - cy
        for (let x = 0; x < size; x++, i++) {
          const u = (x + 0.5) / gap
          const cx = Math.floor(u)
          const fx = u - cx
          // How far this square lies along each of the four arrows around it.
          const along = (ox: number, oy: number) => {
            const a = (cy + oy) * across + cx + ox
            return cos[a] * (fx - ox) + sin[a] * (fy - oy)
          }
          const top = along(0, 0) + (along(1, 0) - along(0, 0)) * ease(fx)
          const bottom = along(0, 1) + (along(1, 1) - along(0, 1)) * ease(fx)
          out[i] += (top + (bottom - top) * ease(fy)) * weight
        }
      }
    }
    // One layer stays within about 0.7 either side of zero.
    const scale = 0.75 / Math.sqrt(total)
    return out.map((v) => Math.min(1, Math.max(0, 0.5 + v * scale)))
  }
}
