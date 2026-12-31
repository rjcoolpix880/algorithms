import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type AnnealingConfig = {
  size: number
  stops: number
  /** Starting heat, 0 to 100. */
  heat: number
  /** Changes to try before it has fully cooled. */
  tries: number
  seed: number
}
type Stop = { x: number; y: number }

/** Shortens a round trip by trying random changes, and sometimes keeping bad ones. */
export class Annealing implements Simulation {
  readonly config: AnnealingConfig
  route: Stop[]
  length: number
  readonly startLength: number
  best: { route: Stop[]; length: number }
  steps = 0
  /** Changes kept even though they made the route longer. */
  worseKept = 0
  /** The two links made by the latest kept change, as positions in the route. */
  latest: [number, number] | null = null
  private random: () => number

  constructor(config: AnnealingConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    const edge = config.size * 0.05
    const place = () => Math.floor(edge + this.random() * (config.size - edge * 2))
    this.route = Array.from({ length: config.stops }, () => ({ x: place(), y: place() }))
    this.length = this.measure()
    this.startLength = this.length
    this.best = { route: this.route.slice(), length: this.length }
  }

  private measure() {
    return this.route.reduce((sum, a, i) => sum + distance(a, this.route[(i + 1) % this.route.length]), 0)
  }
  /** Falls quickly at first, then slowly, to almost nothing. */
  get heat() {
    return this.config.heat * 0.002 ** (this.steps / this.config.tries)
  }
  get finished() {
    return this.steps >= this.config.tries
  }

  step() {
    if (this.finished) return
    const { route } = this
    const n = route.length
    const heat = (this.heat / 100) * this.config.size * 0.5
    this.steps++
    // Reverse the stretch from i+1 to j, which swaps two links for two others.
    let i = Math.floor(this.random() * n)
    let j = Math.floor(this.random() * n)
    if (i > j) [i, j] = [j, i]
    if (j - i >= 2 && !(i === 0 && j === n - 1)) {
      const [a, b, c, d] = [route[i], route[i + 1], route[j], route[(j + 1) % n]]
      const change = distance(a, c) + distance(b, d) - distance(a, b) - distance(c, d)
      const luck = this.random()
      if (change < -1e-9 || (heat > 0 && luck < Math.exp(-change / heat))) {
        if (change > 1e-9) this.worseKept++
        for (let l = i + 1, r = j; l < r; l++, r--) [route[l], route[r]] = [route[r], route[l]]
        this.length += change
        this.latest = [i, j]
        if (this.length < this.best.length - 1e-9) this.best = { route: route.slice(), length: this.length }
      }
    }
    if (this.finished) {
      // Finish on the best route found along the way.
      this.route = this.best.route
      this.length = this.best.length
      this.latest = null
    }
  }
}
const distance = (a: Stop, b: Stop) => Math.hypot(a.x - b.x, a.y - b.y)
