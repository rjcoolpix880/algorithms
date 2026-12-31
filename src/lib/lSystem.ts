import { eachOnLine } from './grid.ts'
import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type Rule = { symbol: string; becomes: string }
export type LSystemConfig = {
  size: number
  start: string
  rules: Rule[]
  rounds: number
  angle: number
  /** Percent of random wobble added to each turn. */
  wobble: number
  seed: number
}

/** Longest text to allow before it stops growing. */
const MAX_LENGTH = 60_000

/** Replaces every symbol by its rule, all at once, for a number of rounds. */
export function expand({ start, rules, rounds }: Pick<LSystemConfig, 'start' | 'rules' | 'rounds'>) {
  const lookup = new Map(rules.map((r) => [r.symbol, r.becomes]))
  let text = start
  let done = 0
  for (; done < rounds; done++) {
    let next = ''
    for (const symbol of text) {
      next += lookup.get(symbol) ?? symbol
      if (next.length > MAX_LENGTH) return { text, rounds: done }
    }
    text = next
  }
  return { text, rounds: done }
}

type Line = { x0: number; y0: number; x1: number; y1: number }

/** Follows the text as drawing instructions, one line per step. */
export class LSystem implements Simulation {
  readonly config: LSystemConfig
  readonly text: string
  /** Rounds completed, which is fewer than asked for if the text got too long. */
  readonly rounds: number
  readonly lines: Line[]
  readonly drawn: Uint8Array
  done = 0

  constructor(config: LSystemConfig) {
    this.config = config
    const { text, rounds } = expand(config)
    this.text = text
    this.rounds = rounds
    this.drawn = new Uint8Array(config.size ** 2)
    this.lines = this.trace()
  }
  get finished() {
    return this.done >= this.lines.length
  }

  private trace(): Line[] {
    const { size, angle, wobble, seed } = this.config
    const random = createRandom(seed)
    const turn = (angle * Math.PI) / 180
    const lines: Line[] = []
    const saved: { x: number; y: number; heading: number }[] = []
    let pen = { x: 0, y: 0, heading: Math.PI / 2 }
    for (const symbol of this.text) {
      const amount = turn * (1 + ((random() * 2 - 1) * wobble) / 100)
      if (symbol === 'F' || symbol === 'G') {
        const x = pen.x + Math.cos(pen.heading)
        const y = pen.y - Math.sin(pen.heading)
        lines.push({ x0: pen.x, y0: pen.y, x1: x, y1: y })
        pen = { ...pen, x, y }
      } else if (symbol === '+') pen = { ...pen, heading: pen.heading - amount }
      else if (symbol === '-') pen = { ...pen, heading: pen.heading + amount }
      else if (symbol === '[') saved.push(pen)
      else if (symbol === ']') pen = saved.pop() ?? pen
    }
    // Scale and center the drawing to fill the grid, with a small margin.
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const l of lines) {
      left = Math.min(left, l.x0, l.x1)
      right = Math.max(right, l.x0, l.x1)
      top = Math.min(top, l.y0, l.y1)
      bottom = Math.max(bottom, l.y0, l.y1)
    }
    const room = size - 1 - Math.round(size * 0.08)
    const scale = room / Math.max(right - left, bottom - top, 1e-6)
    const fitX = (x: number) => Math.round((x - (left + right) / 2) * scale + (size - 1) / 2)
    const fitY = (y: number) => Math.round((y - (top + bottom) / 2) * scale + (size - 1) / 2)
    return lines.map((l) => ({ x0: fitX(l.x0), y0: fitY(l.y0), x1: fitX(l.x1), y1: fitY(l.y1) }))
  }

  step() {
    if (this.finished) return
    const { x0, y0, x1, y1 } = this.lines[this.done++]
    eachOnLine(x0, y0, x1, y1, (x, y) => (this.drawn[y * this.config.size + x] = 1))
  }
}
