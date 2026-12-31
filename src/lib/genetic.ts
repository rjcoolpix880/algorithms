import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type GeneticConfig = {
  size: number
  population: number
  /** How many candidates compete to become each parent. */
  rivals: number
  /** Percent chance that each of a child's two numbers changes. */
  mutation: number
  /** Typical size of that change, in squares. */
  jump: number
  hills: number
  start: 'spread' | 'corner'
  seed: number
}

/** One candidate: a position, which is just two numbers. */
export type Candidate = { x: number; y: number; score: number }

export const MAX_GENERATIONS = 300

export class Genetic implements Simulation {
  readonly config: GeneticConfig
  /** Score of every square, from 0 (worst) to 1 (the single best). */
  readonly land: Float32Array
  readonly top: number
  population: Candidate[]
  generation = 0
  private random: () => number

  constructor(config: GeneticConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    const { size } = config
    const hills = Array.from({ length: config.hills }, () => ({
      x: this.random() * size,
      y: this.random() * size,
      height: 0.45 + this.random() * 0.55,
      width: size * (0.07 + this.random() * 0.09),
    }))
    const raw = Float32Array.from({ length: size * size }, (_, i) =>
      hills.reduce((sum, h) => {
        const d2 = ((i % size) + 0.5 - h.x) ** 2 + (Math.floor(i / size) + 0.5 - h.y) ** 2
        // A sharp hill on a wide base, so there is always some slope to follow.
        return sum + h.height * (Math.exp(-d2 / (2 * h.width ** 2)) + 0.25 * Math.exp(-d2 / (2 * (h.width * 3) ** 2)))
      }, 0),
    )
    let low = Infinity
    let high = -Infinity
    let top = 0
    raw.forEach((v, i) => {
      low = Math.min(low, v)
      if (v > high) (high = v), (top = i)
    })
    this.land = raw.map((v) => (v - low) / (high - low))
    this.top = top
    const reach = config.start === 'corner' ? size * 0.15 : size
    this.population = Array.from({ length: config.population }, () => this.candidate(this.random() * reach, this.random() * reach))
    this.rank()
  }

  get best() {
    return this.population[0]
  }
  get average() {
    return this.population.reduce((sum, c) => sum + c.score, 0) / this.population.length
  }
  get foundTop() {
    return this.square(this.best) === this.top
  }
  get finished() {
    return this.foundTop || this.generation >= MAX_GENERATIONS
  }

  square({ x, y }: { x: number; y: number }) {
    return Math.floor(y) * this.config.size + Math.floor(x)
  }

  private candidate(x: number, y: number): Candidate {
    const limit = this.config.size - 0.001
    const inside = { x: Math.min(limit, Math.max(0, x)), y: Math.min(limit, Math.max(0, y)) }
    return { ...inside, score: this.land[this.square(inside)] }
  }

  private rank() {
    this.population.sort((a, b) => b.score - a.score)
  }

  /** Draw a few candidates at random and keep the best one. */
  private pickParent() {
    let winner = this.population.length
    for (let i = 0; i < this.config.rivals; i++) winner = Math.min(winner, Math.floor(this.random() * this.population.length))
    return this.population[winner]
  }

  private mutate(value: number) {
    if (this.random() * 100 >= this.config.mutation) return value
    // Two random draws make a bell curve: mostly small changes, now and then a big one.
    const bell = Math.sqrt(-2 * Math.log(1 - this.random())) * Math.cos(2 * Math.PI * this.random())
    return value + bell * this.config.jump
  }

  /** Breeds the next generation. */
  step() {
    if (this.finished) return
    const next = [this.best]
    while (next.length < this.config.population) {
      const [a, b] = [this.pickParent(), this.pickParent()]
      const x = this.random() < 0.5 ? a.x : b.x
      const y = this.random() < 0.5 ? a.y : b.y
      next.push(this.candidate(this.mutate(x), this.mutate(y)))
    }
    this.population = next
    this.rank()
    this.generation++
  }
}
