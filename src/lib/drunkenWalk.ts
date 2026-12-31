import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type Direction = 'up' | 'down' | 'left' | 'right'
export type Chances = Record<Direction, number>
export type EdgeRule = 'stop' | 'bounce' | 'wrap'
export type StartRule = 'center' | 'random'

export type WalkConfig = {
  size: number
  /** Percent chance of each direction. Adds up to 100. */
  chances: Chances
  /** Percent chance per step of picking a new direction. Otherwise keep going. */
  turnChance: number
  walkers: number
  start: StartRule
  edge: EdgeRule
  /** Stop once this percent of the grid is open. */
  target: number
  seed: number
}

export type Walker = { x: number; y: number; dx: number; dy: number }

export const directions: Direction[] = ['up', 'down', 'left', 'right']
const vectors: Record<Direction, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

/** Some settings can never reach the target (for example, 100% up), so give up here. */
export const MAX_STEPS = 1_000_000

export class DrunkenWalk implements Simulation {
  readonly config: WalkConfig
  /** How many times each square has been stepped on. 0 = still solid. */
  readonly visits: Uint32Array
  readonly walkers: Walker[]
  steps = 0
  open = 0
  private openAtStart: number
  private random: () => number
  private next = 0

  constructor(config: WalkConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    const { size } = config
    this.visits = new Uint32Array(size * size)
    this.walkers = Array.from({ length: config.walkers }, () => {
      const middle = Math.floor(size / 2)
      const walker: Walker =
        config.start === 'center'
          ? { x: middle, y: middle, dx: 0, dy: 0 }
          : { x: Math.floor(this.random() * size), y: Math.floor(this.random() * size), dx: 0, dy: 0 }
      this.dig(walker)
      return walker
    })
    this.openAtStart = this.open
  }

  /** Steps that landed on open ground or hit the edge. */
  get wasted() {
    return this.steps - (this.open - this.openAtStart)
  }
  get openPercent() {
    return (this.open / this.visits.length) * 100
  }
  get reachedTarget() {
    return this.openPercent >= this.config.target
  }
  get finished() {
    return this.reachedTarget || this.steps >= MAX_STEPS
  }

  /** Moves one walker one square. Walkers take turns. */
  step() {
    if (this.finished) return
    const { size, turnChance, edge } = this.config
    const walker = this.walkers[this.next]
    this.next = (this.next + 1) % this.walkers.length
    this.steps++

    const standing = walker.dx === 0 && walker.dy === 0
    if (standing || this.random() * 100 < turnChance) this.pickDirection(walker)

    let x = walker.x + walker.dx
    let y = walker.y + walker.dy
    if (x < 0 || y < 0 || x >= size || y >= size) {
      if (edge === 'wrap') {
        x = (x + size) % size
        y = (y + size) % size
      } else if (edge === 'bounce') {
        walker.dx *= -1
        walker.dy *= -1
        x = walker.x + walker.dx
        y = walker.y + walker.dy
      } else {
        // Blocked: lose the step and pick a fresh direction next time.
        walker.dx = 0
        walker.dy = 0
        return
      }
    }
    walker.x = x
    walker.y = y
    this.dig(walker)
  }

  private pickDirection(walker: Walker) {
    let roll = this.random() * 100
    let chosen: Direction | undefined
    for (const direction of directions) {
      const chance = this.config.chances[direction]
      if (chance <= 0) continue
      chosen = direction
      roll -= chance
      if (roll < 0) break
    }
    if (chosen) [walker.dx, walker.dy] = vectors[chosen]
  }

  private dig(walker: Walker) {
    const i = walker.y * this.config.size + walker.x
    if (this.visits[i] === 0) this.open++
    this.visits[i]++
  }
}

/**
 * Sets one direction's chance and rescales the rest so all four still total 100.
 * Directions in `held` stay put as long as there's room for them.
 */
export function setChance(chances: Chances, changed: Direction, value: number, held: Direction[] = []): Chances {
  const result = { ...chances, [changed]: value }
  const others = directions.filter((d) => d !== changed)
  const kept = others.filter((d) => held.includes(d))
  const loose = others.filter((d) => !held.includes(d))
  const left = 100 - value
  const forLoose = left - kept.reduce((sum, d) => sum + chances[d], 0)
  if (loose.length === 0) share(result, others, left)
  else if (forLoose >= 0) share(result, loose, forLoose)
  else {
    share(result, loose, 0)
    share(result, kept, left)
  }
  return result
}

/** Rescales some directions to a new total, in whole percents. */
function share(chances: Chances, among: Direction[], total: number) {
  const before = among.reduce((sum, d) => sum + chances[d], 0)
  const exact = among.map((d) => (before > 0 ? (chances[d] / before) * total : total / among.length))
  const whole = exact.map(Math.floor)
  // Hand leftover percents to whoever lost the most to rounding down.
  let spare = total - whole.reduce((a, b) => a + b, 0)
  const byLoss = exact.map((v, i) => [v - whole[i], i]).sort((a, b) => b[0] - a[0])
  for (const [, i] of byLoss) {
    if (spare <= 0) break
    whole[i]++
    spare--
  }
  among.forEach((d, i) => (chances[d] = whole[i]))
}
