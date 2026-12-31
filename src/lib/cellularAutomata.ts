import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type AutomataConfig = {
  size: number
  /** Percent of squares filled at the start. */
  density: number
  /** An empty square fills in when it has one of these neighbor counts. */
  born: number[]
  /** A filled square stays when it has one of these neighbor counts. */
  survives: number[]
  wrap: boolean
  seed: number
}

export class CellularAutomata implements Simulation {
  readonly config: AutomataConfig
  cells: Uint8Array
  /** Squares filled in by the latest step. */
  fresh: Uint8Array
  generation = 0
  changed = -1

  constructor(config: AutomataConfig) {
    this.config = config
    const random = createRandom(config.seed)
    const n = config.size * config.size
    this.cells = Uint8Array.from({ length: n }, () => (random() * 100 < config.density ? 1 : 0))
    this.fresh = new Uint8Array(n)
  }

  /** Finished once a step changes nothing. Patterns that repeat keep running. */
  get finished() {
    return this.changed === 0
  }
  get filledPercent() {
    return (this.cells.reduce((sum, c) => sum + c, 0) / this.cells.length) * 100
  }

  neighbors(x: number, y: number) {
    const { size, wrap } = this.config
    let count = 0
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue
        let nx = x + dx
        let ny = y + dy
        if (wrap) {
          nx = (nx + size) % size
          ny = (ny + size) % size
        } else if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue
        count += this.cells[ny * size + nx]
      }
    return count
  }

  step() {
    if (this.finished) return
    const { size, born, survives } = this.config
    const next = new Uint8Array(this.cells.length)
    const fresh = new Uint8Array(this.cells.length)
    this.changed = 0
    for (let y = 0, i = 0; y < size; y++)
      for (let x = 0; x < size; x++, i++) {
        const was = this.cells[i]
        next[i] = (was ? survives : born).includes(this.neighbors(x, y)) ? 1 : 0
        if (next[i] !== was) this.changed++
        if (next[i] && !was) fresh[i] = 1
      }
    this.cells = next
    this.fresh = fresh
    this.generation++
  }

  set(x: number, y: number, filled: boolean) {
    const i = y * this.config.size + x
    this.cells[i] = filled ? 1 : 0
    this.fresh[i] = 0
    this.changed = -1
  }
}
