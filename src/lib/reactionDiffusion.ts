import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type ReactionConfig = {
  size: number
  /** How fast food is added. */
  feed: number
  /** How fast the growing chemical is removed. */
  kill: number
  /** Scales how far both chemicals spread, which scales the pattern. */
  scale: number
  drops: number
  seed: number
}

/** The Gray-Scott model: one chemical is food, the other eats it and spreads. */
export class ReactionDiffusion implements Simulation {
  readonly config: ReactionConfig
  readonly finished = false
  food: Float32Array
  growth: Float32Array
  steps = 0
  private nextFood: Float32Array
  private nextGrowth: Float32Array

  constructor(config: ReactionConfig) {
    this.config = config
    const n = config.size * config.size
    this.food = new Float32Array(n).fill(1)
    this.growth = new Float32Array(n)
    this.nextFood = new Float32Array(n)
    this.nextGrowth = new Float32Array(n)
    const random = createRandom(config.seed)
    for (let i = 0; i < config.drops; i++) this.drop(Math.floor(random() * config.size), Math.floor(random() * config.size))
  }

  /** Adds a small square of the growing chemical. */
  drop(cx: number, cy: number) {
    const { size } = this.config
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const i = ((cy + dy + size) % size) * size + ((cx + dx + size) % size)
        this.food[i] = 0.5
        this.growth[i] = 0.5
      }
  }

  step() {
    const { size, feed, kill, scale } = this.config
    const { food, growth, nextFood, nextGrowth } = this
    const foodSpread = 1 * scale
    const growthSpread = 0.5 * scale
    for (let y = 0; y < size; y++) {
      const up = ((y + size - 1) % size) * size
      const row = y * size
      const down = ((y + 1) % size) * size
      for (let x = 0; x < size; x++) {
        const l = x === 0 ? size - 1 : x - 1
        const r = x === size - 1 ? 0 : x + 1
        const i = row + x
        const a = food[i]
        const b = growth[i]
        // Difference from the 8 squares around, with sides counting more than corners.
        const spreadA =
          (food[row + l] + food[row + r] + food[up + x] + food[down + x]) * 0.2 +
          (food[up + l] + food[up + r] + food[down + l] + food[down + r]) * 0.05 - a
        const spreadB =
          (growth[row + l] + growth[row + r] + growth[up + x] + growth[down + x]) * 0.2 +
          (growth[up + l] + growth[up + r] + growth[down + l] + growth[down + r]) * 0.05 - b
        const eaten = a * b * b
        nextFood[i] = a + foodSpread * spreadA - eaten + feed * (1 - a)
        nextGrowth[i] = b + growthSpread * spreadB + eaten - (kill + feed) * b
      }
    }
    this.food = nextFood
    this.growth = nextGrowth
    this.nextFood = food
    this.nextGrowth = growth
    this.steps++
  }
}
