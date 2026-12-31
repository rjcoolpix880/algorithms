import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type PackingConfig = {
  size: number
  /** Most circles allowed. */
  circles: number
  smallest: number
  largest: number
  gap: number
  seed: number
}
export type Circle = { x: number; y: number; r: number; growing: boolean }

const GROWTH = 0.25
/** Failed attempts in a row before calling it full. */
const PATIENCE = 60

export class CirclePacking implements Simulation {
  readonly config: PackingConfig
  readonly circles: Circle[] = []
  private misses = 0
  private random: () => number

  constructor(config: PackingConfig) {
    this.config = config
    this.random = createRandom(config.seed)
  }

  get finished() {
    const full = this.misses >= PATIENCE || this.circles.length >= this.config.circles
    return full && this.circles.every((c) => !c.growing)
  }

  /** The largest circle that would fit at this spot. */
  private room(x: number, y: number, ignore?: Circle) {
    const { size, gap } = this.config
    let room = Math.min(x, y, size - x, size - y)
    for (const c of this.circles) if (c !== ignore) room = Math.min(room, Math.hypot(c.x - x, c.y - y) - c.r - gap)
    return room
  }

  /** Starts a circle here if there's room. */
  plant(x: number, y: number) {
    if (this.room(x, y) < this.config.smallest) return false
    this.circles.push({ x, y, r: this.config.smallest, growing: true })
    this.misses = 0
    return true
  }

  step() {
    if (this.finished) return
    for (const c of this.circles) {
      if (!c.growing) continue
      const limit = Math.min(this.config.largest, this.room(c.x, c.y, c))
      if (c.r + GROWTH < limit) c.r += GROWTH
      else {
        c.r = Math.max(c.r, limit)
        c.growing = false
      }
    }
    if (this.circles.length >= this.config.circles || this.misses >= PATIENCE) return
    for (let tries = 0; tries < 10; tries++)
      if (this.plant(this.random() * this.config.size, this.random() * this.config.size)) return
    this.misses++
  }

  /** Which circle covers each square, or -1. */
  cover() {
    const { size } = this.config
    const map = new Int16Array(size * size).fill(-1)
    this.circles.forEach((c, n) => {
      for (let y = Math.max(0, Math.floor(c.y - c.r)); y < Math.min(size, c.y + c.r); y++)
        for (let x = Math.max(0, Math.floor(c.x - c.r)); x < Math.min(size, c.x + c.r); x++)
          if (Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= c.r) map[y * size + x] = n
    })
    return map
  }
}
