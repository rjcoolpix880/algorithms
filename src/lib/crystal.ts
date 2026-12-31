import { scatter } from './grid.ts'
import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type CrystalConfig = {
  size: number
  from: 'center' | 'bottom' | 'edges' | 'scattered'
  /** How many squares it grows from. Scattered only. */
  seeds: number
  /** Chance of sticking on contact, as a percent. */
  sticky: number
  /** How strongly drifters are pulled toward the start, as a percent. */
  pull: number
  /** Most squares the crystal can have. */
  pieces: number
  seed: number
}
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

/** Diffusion-limited aggregation: drifters wander at random and freeze where they touch. */
export class Crystal implements Simulation {
  readonly config: CrystalConfig
  readonly solid: Uint8Array
  count = 0
  /** Every square the last drifter passed through, ending where it stuck. */
  path: number[] = []
  private seeds: number[][] = []
  private random: () => number
  private full = false
  /** How far the crystal has grown from its start. */
  private reach = 1

  constructor(config: CrystalConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    const { size, from } = config
    this.solid = new Uint8Array(size * size)
    const middle = Math.floor(size / 2)
    for (let i = 0; i < size; i++) {
      if (from === 'bottom') this.solid[(size - 1) * size + i] = 1
      if (from === 'edges') for (const at of [i, (size - 1) * size + i, i * size, i * size + size - 1]) this.solid[at] = 1
    }
    if (from === 'center') this.seeds = [[middle, middle]]
    if (from === 'scattered') this.seeds = scatter(config.seeds, 'square', this.random).map((p) => p.map((v) => Math.floor(v * size)))
    for (const [x, y] of this.seeds) this.solid[y * size + x] = 1
  }
  get finished() {
    return this.full || this.count >= this.config.pieces
  }
  /** Distance from the start, which is the middle, the bottom or the nearest edge. */
  private away(x: number, y: number) {
    const { size, from } = this.config
    if (from === 'center') return Math.hypot(x - Math.floor(size / 2), y - Math.floor(size / 2))
    if (from === 'bottom') return size - 1 - y
    return Math.min(x, y, size - 1 - x, size - 1 - y)
  }
  private launch(): [number, number] | null {
    const { size, from } = this.config
    const middle = Math.floor(size / 2)
    if (from === 'bottom') return [Math.floor(this.random() * size), Math.max(0, size - 1 - this.reach - 6)]
    if (from === 'edges' || from === 'scattered') {
      // Anywhere with open space around it. When there's none left, the grid is full.
      for (let attempt = 0; attempt < 400; attempt++) {
        const [x, y] = [Math.floor(this.random() * size), Math.floor(this.random() * size)]
        let open = true
        for (let dy = -5; dy <= 5 && open; dy++)
          for (let dx = -5; dx <= 5 && open; dx++) open = x + dx >= 0 && y + dy >= 0 && x + dx < size && y + dy < size && !this.solid[(y + dy) * size + x + dx]
        if (open) return [x, y]
      }
      return null
    }
    const angle = this.random() * Math.PI * 2
    const r = Math.min(middle - 1, this.reach + 5)
    return [Math.round(middle + Math.cos(angle) * r), Math.round(middle + Math.sin(angle) * r)]
  }
  step() {
    if (this.finished) return
    const { size, from, sticky, pull } = this.config
    const start = this.launch()
    if (!start || this.solid[start[1] * size + start[0]]) {
      this.full = true
      return
    }
    let [x, y] = start
    const middle = Math.floor(size / 2)
    this.path = [y * size + x]
    for (;;) {
      const touching = SIDES.some(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < size && y + dy < size && this.solid[(y + dy) * size + x + dx])
      if (touching && this.random() * 100 < sticky) break
      let [dx, dy] = SIDES[Math.floor(this.random() * 4)] as readonly [number, number]
      if (this.random() * 100 < pull) {
        if (from === 'bottom') [dx, dy] = [0, 1]
        else {
          // Toward the closest seed, or away from the middle when growing from the edges.
          const sign = from === 'edges' ? -1 : 1
          const away = ([sx, sy]: number[]) => Math.hypot(sx - x, sy - y)
          const [tx, ty] = from === 'edges' ? [middle, middle] : this.seeds.reduce((a, b) => (away(b) < away(a) ? b : a))
          const [ox, oy] = [tx - x, ty - y]
          const sideways = this.random() * (Math.abs(ox) + Math.abs(oy)) < Math.abs(ox)
          ;[dx, dy] = sideways ? [Math.sign(ox) * sign, 0] : [0, Math.sign(oy) * sign]
        }
      }
      // Drifters stay on the grid, and can't pass through the crystal.
      const [nx, ny] = [Math.min(size - 1, Math.max(0, x + dx)), Math.min(size - 1, Math.max(0, y + dy))]
      if (this.solid[ny * size + nx]) continue
      ;[x, y] = [nx, ny]
      this.path.push(y * size + x)
    }
    this.solid[y * size + x] = 1
    this.count++
    this.reach = Math.max(this.reach, this.away(x, y))
    if ((from === 'center' || from === 'bottom') && this.reach >= (from === 'center' ? middle : size) - 2) this.full = true
  }
}
