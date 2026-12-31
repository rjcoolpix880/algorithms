import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type SlimeConfig = {
  size: number
  walkers: number
  /** How far ahead each walker smells, in squares. */
  ahead: number
  /** Angle between the middle and side smells, in degrees. */
  spread: number
  /** Sharpest turn per step, in degrees. */
  turn: number
  /** Percent of the trail that fades every step. */
  fade: number
  food: number
  seed: number
}

export class SlimeMold implements Simulation {
  readonly config: SlimeConfig
  readonly finished = false
  trail: Float32Array
  /** Squares that keep giving off scent. */
  readonly food: Set<number>
  steps = 0
  private spare: Float32Array
  private x: Float32Array
  private y: Float32Array
  private heading: Float32Array
  /** How many walkers stand on each square. */
  private standing: Uint16Array
  private random: () => number

  constructor(config: SlimeConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    const { size, walkers } = config
    this.trail = new Float32Array(size * size)
    this.spare = new Float32Array(size * size)
    const inset = size * 0.1
    this.food = new Set(
      Array.from({ length: config.food }, () => {
        const place = () => Math.floor(inset + this.random() * (size - inset * 2))
        return place() * size + place()
      }),
    )
    this.x = Float32Array.from({ length: walkers }, () => this.random() * size)
    this.y = Float32Array.from({ length: walkers }, () => this.random() * size)
    this.heading = Float32Array.from({ length: walkers }, () => this.random() * Math.PI * 2)
    this.standing = new Uint16Array(size * size)
    for (let i = 0; i < walkers; i++) this.standing[this.square(this.x[i], this.y[i])]++
  }

  private wrap(v: number) {
    const { size } = this.config
    const wrapped = ((v % size) + size) % size
    return wrapped >= size ? 0 : wrapped
  }
  private square(x: number, y: number) {
    return Math.floor(y) * this.config.size + Math.floor(x)
  }
  private smell(i: number, angle: number) {
    const { ahead, size } = this.config
    const x = Math.floor(this.wrap(this.x[i] + Math.cos(angle) * ahead))
    const y = Math.floor(this.wrap(this.y[i] + Math.sin(angle) * ahead))
    return this.trail[y * size + x]
  }

  step() {
    const { size, fade } = this.config
    const spread = (this.config.spread * Math.PI) / 180
    const turn = (this.config.turn * Math.PI) / 180
    for (let i = 0; i < this.x.length; i++) {
      const h = this.heading[i]
      const middle = this.smell(i, h)
      const left = this.smell(i, h - spread)
      const right = this.smell(i, h + spread)
      if (middle < left && middle < right) this.heading[i] += this.random() < 0.5 ? -turn : turn
      else if (left > middle || right > middle) this.heading[i] += left > right ? -turn : turn
      const x = this.wrap(this.x[i] + Math.cos(this.heading[i]))
      const y = this.wrap(this.y[i] + Math.sin(this.heading[i]))
      const [from, to] = [this.square(this.x[i], this.y[i]), this.square(x, y)]
      // Only one walker fits on a square. If the way is blocked, face somewhere new.
      if (to !== from && this.standing[to] > 0) {
        this.heading[i] = this.random() * Math.PI * 2
        continue
      }
      this.standing[from]--
      this.standing[to]++
      this.x[i] = x
      this.y[i] = y
      this.trail[to] += 0.2
    }
    for (const i of this.food) {
      const [fx, fy] = [i % size, Math.floor(i / size)]
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) this.trail[((fy + dy + size) % size) * size + ((fx + dx + size) % size)] += 0.5
    }
    // Soften the trail a little, then let it fade.
    const { trail, spare } = this
    const keep = 1 - fade / 100
    for (let y = 0; y < size; y++) {
      const up = ((y + size - 1) % size) * size
      const row = y * size
      const down = ((y + 1) % size) * size
      for (let x = 0; x < size; x++) {
        const l = x === 0 ? size - 1 : x - 1
        const r = x === size - 1 ? 0 : x + 1
        const around =
          trail[up + l] + trail[up + x] + trail[up + r] + trail[row + l] + trail[row + r] + trail[down + l] + trail[down + x] + trail[down + r]
        spare[row + x] = Math.min(5, (trail[row + x] * 0.6 + (around / 8) * 0.4) * keep)
      }
    }
    this.trail = spare
    this.spare = trail
    this.steps++
  }
}
