import { eachOnLine, insideShape, scatter, type Shape } from './grid.ts'
import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type FoldingConfig = {
  size: number
  /** Gap the line keeps from itself, in squares. */
  gap: number
  /** New points added per 100 points, each step. */
  growth: number
  /** How strongly the line straightens itself out, 0 to 100. */
  smooth: number
  /** What it starts with, and how many. */
  start: 'loops' | 'lines'
  count: number
  shape: Shape
  seed: number
}
export type Point = { x: number; y: number }
/** Points only get added where the line isn't already squashed. */
const ROOMY = 0.6

/** Differential growth: a line keeps getting longer, but has to stay clear of itself. */
export class Folding implements Simulation {
  readonly config: FoldingConfig
  /** Each line is a list of points. Rings join back up at the end. */
  lines: { points: Point[]; closed: boolean }[]
  steps = 0
  finished = false
  private random: () => number
  private quiet = 0

  constructor(config: FoldingConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    const { size, start, count, gap, shape } = config
    const jitter = () => (this.random() - 0.5) * 0.4
    const ring = (cx: number, cy: number, r: number) => {
      const points = Math.max(8, Math.round((2 * Math.PI * r) / this.spacing))
      return {
        closed: true,
        points: Array.from({ length: points }, (_, i) => ({ x: cx + Math.cos((i / points) * Math.PI * 2) * r + jitter(), y: cy + Math.sin((i / points) * Math.PI * 2) * r + jitter() })),
      }
    }
    if (start === 'loops') {
      // Many loops start out smaller, so they don't overlap.
      const r = Math.min(Math.max(gap * 1.2, size * 0.08), (size * 0.25) / Math.sqrt(count))
      const places = count === 1 ? [[0.5, 0.5]] : scatter(count, shape, this.random, r / size)
      this.lines = places.map(([x, y]) => ring(x * size, y * size, r))
    } else {
      const points = Math.round((size * 0.5) / this.spacing)
      this.lines = Array.from({ length: count }, (_, n) => ({
        closed: false,
        points: Array.from({ length: points }, (_, i) => ({ x: size * 0.25 + (i / (points - 1)) * size * 0.5, y: (size * (n + 1)) / (count + 1) + jitter() }))
          .filter((p) => insideShape(shape, p.x / size, p.y / size)),
      })).filter((line) => line.points.length > 3)
    }
  }
  /** Distance between neighboring points. */
  private get spacing() {
    return Math.max(0.8, this.config.gap * 0.4)
  }
  get length() {
    let total = 0
    for (const { points, closed } of this.lines)
      points.forEach((p, i) => {
        const q = points[i + 1] ?? (closed ? points[0] : p)
        total += Math.hypot(q.x - p.x, q.y - p.y)
      })
    return total
  }

  step() {
    if (this.finished) return
    this.steps++
    const { size, gap, growth, smooth, shape } = this.config
    const all = this.lines.flatMap((line, l) => line.points.map((p, i) => ({ p, l, i })))
    // Sort points into bins, so each one only checks its surroundings.
    const across = Math.ceil(size / gap)
    const bin = (v: number) => Math.min(across - 1, Math.max(0, Math.floor(v / gap)))
    const bins: (typeof all)[] = Array.from({ length: across * across }, () => [])
    for (const item of all) bins[bin(item.p.y) * across + bin(item.p.x)].push(item)
    const crowding = new Map<Point, number>()
    const moves = all.map(({ p, l, i }) => {
      const { points, closed } = this.lines[l]
      const count = points.length
      const before = points[i - 1] ?? (closed ? points[count - 1] : null)
      const after = points[i + 1] ?? (closed ? points[0] : null)
      let [mx, my] = [0, 0]
      let crowd = 0
      // Stay connected: neighbors pull when they drift too far.
      for (const q of [before, after]) {
        if (!q) continue
        const d = Math.hypot(q.x - p.x, q.y - p.y) || 1e-6
        const pull = ((d - this.spacing) / d) * 0.3
        mx += (q.x - p.x) * pull
        my += (q.y - p.y) * pull
      }
      if (before && after) {
        mx += ((before.x + after.x) / 2 - p.x) * (smooth / 100) * 0.8
        my += ((before.y + after.y) / 2 - p.y) * (smooth / 100) * 0.8
      }
      // Keep clear of every other part of the line.
      for (let by = Math.max(0, bin(p.y) - 1); by <= Math.min(across - 1, bin(p.y) + 1); by++)
        for (let bx = Math.max(0, bin(p.x) - 1); bx <= Math.min(across - 1, bin(p.x) + 1); bx++)
          for (const other of bins[by * across + bx]) {
            if (other.p === p || other.p === before || other.p === after) continue
            const [dx, dy] = [p.x - other.p.x, p.y - other.p.y]
            const d = Math.hypot(dx, dy) || 1e-6
            if (d >= gap) continue
            const push = (1 - d / gap) * 0.45
            crowd += push
            mx += (dx / d) * push
            my += (dy / d) * push
          }
      crowding.set(p, crowd)
      const limit = 0.6 / Math.max(0.6, Math.hypot(mx, my))
      return { x: p.x + mx * limit, y: p.y + my * limit }
    })
    let moved = 0
    all.forEach(({ p }, n) => {
      const to = moves[n]
      if (!insideShape(shape, to.x / size, to.y / size)) return
      moved += Math.hypot(to.x - p.x, to.y - p.y)
      p.x = to.x
      p.y = to.y
    })

    // Grow: split links that have stretched, plus a few at random where there's room.
    let added = 0
    for (const line of this.lines) {
      const next: Point[] = []
      line.points.forEach((p, i) => {
        next.push(p)
        const q = line.points[i + 1] ?? (line.closed ? line.points[0] : null)
        if (!q) return
        const d = Math.hypot(q.x - p.x, q.y - p.y)
        if (d > this.spacing * 1.5 || (d > this.spacing * 0.75 && crowding.get(p)! < ROOMY && this.random() * 100 < growth)) {
          next.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })
          added++
        }
      })
      line.points = next
    }
    // Full: there's no room left to add anything worth having.
    this.quiet = added < all.length * 0.002 || moved / all.length < 0.01 ? this.quiet + 1 : 0
    const room = (size * size) / (gap * this.spacing)
    if (this.quiet > 30 || all.length > room * 2) this.finished = true
  }

  /** Marks the squares the lines pass over. */
  draw() {
    const { size } = this.config
    const map = new Uint8Array(size * size)
    const square = (v: number) => Math.min(size - 1, Math.max(0, Math.floor(v)))
    for (const { points, closed } of this.lines)
      points.forEach((p, i) => {
        const q = points[i + 1] ?? (closed ? points[0] : p)
        eachOnLine(square(p.x), square(p.y), square(q.x), square(q.y), (x, y) => (map[y * size + x] = 1))
      })
    return map
  }
}
