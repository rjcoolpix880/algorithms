import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type TileType = 'blank' | 'end' | 'straight' | 'corner' | 'tee' | 'cross'
export type Weights = Record<TileType, number>
export type CollapseConfig = {
  /** Tiles along each side. */
  across: number
  /** How likely each kind of tile is. 0 removes it. */
  weights: Weights
  /** No paths may leave the grid. */
  sealed: boolean
  seed: number
}

/** Squares along each side of a tile. */
export const TILE = 5

// A tile is four yes/no answers, one bit per side: does a path leave this way?
// Up = 1, right = 2, down = 4, left = 8. That makes exactly 16 tiles.
const sides = [
  { bit: 1, dx: 0, dy: -1, opposite: 4 },
  { bit: 2, dx: 1, dy: 0, opposite: 8 },
  { bit: 4, dx: 0, dy: 1, opposite: 1 },
  { bit: 8, dx: -1, dy: 0, opposite: 2 },
]
const typeOf = (tile: number): TileType => {
  const exits = sides.filter((s) => tile & s.bit).length
  if (exits === 0) return 'blank'
  if (exits === 1) return 'end'
  if (exits === 2) return tile === 5 || tile === 10 ? 'straight' : 'corner'
  return exits === 3 ? 'tee' : 'cross'
}
const tiles = Array.from({ length: 16 }, (_, tile) => {
  const type = typeOf(tile)
  return { type, turns: { blank: 1, end: 4, straight: 2, corner: 4, tee: 4, cross: 1 }[type] }
})

/** Is this square of the tile part of a path? */
export function isPath(tile: number, x: number, y: number) {
  const middle = (TILE - 1) / 2
  if (x === middle && y === middle) return tile !== 0
  if (x === middle) return Boolean(tile & (y < middle ? 1 : 4))
  if (y === middle) return Boolean(tile & (x > middle ? 2 : 8))
  return false
}

const MAX_RETRIES = 300

export class WaveCollapse implements Simulation {
  readonly config: CollapseConfig
  /** Tiles still possible in each place, one bit per tile. */
  readonly options: Uint16Array
  /** The chosen tile in each place, or -1. */
  readonly chosen: Int8Array
  settled = 0
  retries = 0
  /** The latest place to be chosen, or -1. */
  latest = -1
  private random: () => number
  private allowed = 0

  constructor(config: CollapseConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    const n = config.across ** 2
    this.options = new Uint16Array(n)
    this.chosen = new Int8Array(n).fill(-1)
    tiles.forEach(({ type }, tile) => {
      if (config.weights[type] > 0) this.allowed |= 1 << tile
    })
    this.reopen(() => true)
  }

  get failed() {
    return this.allowed === 0 || this.retries >= MAX_RETRIES
  }
  get finished() {
    return this.settled === this.chosen.length || this.failed
  }

  optionsLeft(place: number) {
    let count = 0
    for (let bits = this.options[place]; bits; bits &= bits - 1) count++
    return count
  }

  /** Picks the most constrained place, chooses a tile for it, and updates its neighbors. */
  step() {
    if (this.finished) return
    let place = -1
    let fewest = Infinity
    for (let i = 0; i < this.chosen.length; i++) {
      if (this.chosen[i] !== -1) continue
      const score = this.optionsLeft(i) + this.random() * 0.5
      if (score < fewest) (fewest = score), (place = i)
    }
    this.latest = place
    const tile = this.pickTile(this.options[place])
    if (tile === -1) return this.clearAround(place)
    this.options[place] = 1 << tile
    this.chosen[place] = tile
    this.settled++
    const stuck = this.spread([place])
    if (stuck !== -1) this.clearAround(stuck)
  }

  private pickTile(options: number) {
    const weight = (tile: number) => (options & (1 << tile) ? this.config.weights[tiles[tile].type] / tiles[tile].turns : 0)
    let total = 0
    for (let tile = 0; tile < 16; tile++) total += weight(tile)
    let roll = this.random() * total
    let last = -1
    for (let tile = 0; tile < 16; tile++) {
      if (weight(tile) === 0) continue
      last = tile
      roll -= weight(tile)
      if (roll < 0) break
    }
    return last
  }

  /** Removes tiles that no longer fit, rippling outward. Returns a place with nothing left, or -1. */
  private spread(queue: number[]): number {
    const { across } = this.config
    while (queue.length) {
      const place = queue.pop()!
      const [x, y] = [place % across, Math.floor(place / across)]
      for (const { bit, dx, dy, opposite } of sides) {
        const [nx, ny] = [x + dx, y + dy]
        if (nx < 0 || ny < 0 || nx >= across || ny >= across) continue
        let canOpen = false
        let canClose = false
        for (let tile = 0; tile < 16; tile++) {
          if (!(this.options[place] & (1 << tile))) continue
          if (tile & bit) canOpen = true
          else canClose = true
        }
        const next = ny * across + nx
        let kept = 0
        for (let tile = 0; tile < 16; tile++)
          if (this.options[next] & (1 << tile) && (tile & opposite ? canOpen : canClose)) kept |= 1 << tile
        if (kept === this.options[next]) continue
        this.options[next] = kept
        if (kept === 0) return next
        queue.push(next)
      }
    }
    return -1
  }

  /** Hit a dead end: wipe the area around it and try again from there. */
  private clearAround(place: number) {
    this.retries++
    const { across } = this.config
    // Wipe a wider area if the same trouble keeps coming back.
    const reach = 1 + Math.floor(this.retries / 10)
    const [px, py] = [place % across, Math.floor(place / across)]
    this.reopen((x, y) => Math.abs(x - px) <= reach && Math.abs(y - py) <= reach)
  }

  private reopen(clear: (x: number, y: number) => boolean) {
    const { across, sealed } = this.config
    this.settled = 0
    const everywhere: number[] = []
    for (let i = 0; i < this.chosen.length; i++) {
      const [x, y] = [i % across, Math.floor(i / across)]
      if (clear(x, y)) this.chosen[i] = -1
      if (this.chosen[i] !== -1) {
        this.options[i] = 1 << this.chosen[i]
        this.settled++
      } else {
        this.options[i] = this.allowed
        if (sealed)
          for (const { bit, dx, dy } of sides) {
            const outside = x + dx < 0 || y + dy < 0 || x + dx >= across || y + dy >= across
            if (!outside) continue
            for (let tile = 0; tile < 16; tile++) if (tile & bit) this.options[i] &= ~(1 << tile)
          }
      }
      everywhere.push(i)
    }
    this.spread(everywhere)
  }

  /** Do all neighboring tiles line up? */
  get valid() {
    const { across } = this.config
    return this.chosen.every((tile, i) => {
      if (tile === -1) return false
      const right = i % across === across - 1 || Boolean(tile & 2) === Boolean(this.chosen[i + 1] & 8)
      const below = i + across >= this.chosen.length || Boolean(tile & 4) === Boolean(this.chosen[i + across] & 1)
      return right && below
    })
  }
}
