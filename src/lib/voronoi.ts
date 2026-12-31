import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type Metric = 'straight' | 'blocks' | 'square'
export type VoronoiConfig = {
  size: number
  points: number
  /** How many times points move to the middle of their region. */
  rounds: number
  metric: Metric
  seed: number
}

const measure: Record<Metric, (dx: number, dy: number) => number> = {
  straight: (dx, dy) => Math.hypot(dx, dy),
  blocks: (dx, dy) => Math.abs(dx) + Math.abs(dy),
  square: (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)),
}

/** Regions grow out from every point, then points can drift to the middle of their region. */
export class Voronoi implements Simulation {
  readonly config: VoronoiConfig
  readonly points: { x: number; y: number }[]
  /** Which point is nearest to each square, and how far away it is. */
  readonly owner: Int16Array
  readonly distance: Float32Array
  radius = 0
  grown = false
  round = 0
  private settled = false

  constructor(config: VoronoiConfig) {
    this.config = config
    const random = createRandom(config.seed)
    const { size } = config
    this.points = Array.from({ length: config.points }, () => ({ x: random() * size, y: random() * size }))
    this.owner = new Int16Array(size * size)
    this.distance = new Float32Array(size * size)
    this.assign()
  }

  get finished() {
    return this.grown && (this.settled || this.round >= this.config.rounds)
  }

  step() {
    if (this.finished) return
    if (!this.grown) {
      this.radius += this.config.size / 100
      this.grown = this.distance.every((d) => d <= this.radius)
      return
    }
    this.relax()
    this.round++
  }

  /** Lloyd's algorithm: move every point to the average position of its region. */
  private relax() {
    const { size } = this.config
    const sums = this.points.map(() => ({ x: 0, y: 0, n: 0 }))
    this.owner.forEach((o, i) => {
      sums[o].x += (i % size) + 0.5
      sums[o].y += Math.floor(i / size) + 0.5
      sums[o].n++
    })
    let furthest = 0
    this.points.forEach((p, i) => {
      const { x, y, n } = sums[i]
      if (n === 0) return
      furthest = Math.max(furthest, Math.hypot(x / n - p.x, y / n - p.y))
      p.x = x / n
      p.y = y / n
    })
    this.settled = furthest < 0.01
    this.assign()
  }

  private assign() {
    const { size, metric } = this.config
    const far = measure[metric]
    for (let y = 0, i = 0; y < size; y++)
      for (let x = 0; x < size; x++, i++) {
        let best = Infinity
        let owner = 0
        for (let p = 0; p < this.points.length; p++) {
          const d = far(x + 0.5 - this.points[p].x, y + 0.5 - this.points[p].y)
          if (d < best) (best = d), (owner = p)
        }
        this.owner[i] = owner
        this.distance[i] = best
      }
  }

  nearestPoint(x: number, y: number) {
    return this.owner[y * this.config.size + x]
  }

  movePoint(index: number, x: number, y: number) {
    this.points[index].x = x + 0.5
    this.points[index].y = y + 0.5
    this.grown = true
    this.settled = false
    this.assign()
  }

  /** True where a region meets a different one to its right or below. */
  isBorder(i: number) {
    const { size } = this.config
    const right = i % size < size - 1 && this.owner[i] !== this.owner[i + 1]
    const below = i + size < this.owner.length && this.owner[i] !== this.owner[i + size]
    return right || below
  }

  /** Squares in the smallest and largest regions. */
  regionSizes() {
    const counts = new Array<number>(this.points.length).fill(0)
    for (const o of this.owner) counts[o]++
    return { smallest: Math.min(...counts), largest: Math.max(...counts) }
  }
}
