import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type CutoutConfig = {
  size: number
  holes: 'worms' | 'slots' | 'blobs' | 'blocks'
  /** Width of the cuts, in squares. */
  cut: number
  /** Narrowest strip of material allowed, in squares. */
  bar: number
  /** Longest a hole can get, in cuts. */
  longest: number
  /** Stop once this percent is cut away. */
  amount: number
  /** Heaviest load allowed on any square, compared to the uncut sheet. */
  limit: number
  held: 'edges' | 'top'
  seed: number
}
type Hole = { squares: number[]; x: number; y: number; direction: number; w: number; h: number; length: number }
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const

/**
 * Checks a sheet by sliding a block over it, `bar` squares wide. If the block can reach
 * every bit of material without crossing a hole, it is all one piece with no thin links.
 */
export function holdsTogether(cut: Uint8Array, size: number, bar: number) {
  // fits[i]: the largest solid block with its bottom right corner here.
  const fits = new Uint8Array(size * size)
  let start = -1
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i++) {
      if (cut[i]) continue
      fits[i] = x && y ? Math.min(bar, fits[i - 1], fits[i - size], fits[i - size - 1]) + 1 : 1
      if (fits[i] > bar) fits[i] = bar
      if (fits[i] === bar) start = i
    }
  if (start < 0) return false
  const covered = new Uint8Array(size * size)
  const seen = new Uint8Array(size * size)
  const queue = [start]
  seen[start] = 1
  for (const at of queue) {
    for (let dy = 0; dy < bar; dy++) for (let dx = 0; dx < bar; dx++) covered[at - dy * size - dx] = 1
    const x = at % size
    for (const to of [x > 0 ? at - 1 : -1, x < size - 1 ? at + 1 : -1, at - size, at + size])
      if (to >= 0 && to < fits.length && fits[to] === bar && !seen[to]) (seen[to] = 1), queue.push(to)
  }
  for (let i = 0; i < cut.length; i++) if (!cut[i] && !covered[i]) return false
  return true
}

/**
 * Estimates how much weight passes through each square on its way to the held edge.
 * Every square weighs 1, and weight spreads out over the available routes like water through
 * a network of pipes. `guess` is reused between calls to settle faster.
 */
export function loads(cut: Uint8Array, size: number, held: 'edges' | 'top', guess: Float64Array) {
  // Number the material squares, so the loops below skip the holes. Slot `n` stays empty,
  // and stands in for neighbors that aren't there.
  const slot = new Int32Array(size * size).fill(-1)
  let n = 0
  for (let i = 0; i < cut.length; i++) if (!cut[i]) slot[i] = n++
  const near = new Int32Array(n * 4).fill(n)
  const spokes = new Float64Array(n)
  const u = new Float64Array(n + 1)
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i++) {
      const at = slot[i]
      if (at < 0) continue
      u[at] = guess[i]
      for (let s = 0; s < 4; s++) {
        const [nx, ny] = [x + SIDES[s][0], y + SIDES[s][1]]
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) spokes[at] += held === 'edges' || ny < 0 ? 1 : 0
        else if (!cut[ny * size + nx]) (near[at * 4 + s] = slot[ny * size + nx]), spokes[at]++
      }
    }
  // Conjugate gradient, the standard way to settle a network like this.
  const [r, p, q] = [new Float64Array(n), new Float64Array(n + 1), new Float64Array(n)]
  let rz = 0
  for (let i = 0, k = 0; i < n; i++, k += 4) {
    r[i] = 1 - (spokes[i] * u[i] - u[near[k]] - u[near[k + 1]] - u[near[k + 2]] - u[near[k + 3]])
    p[i] = r[i] / spokes[i]
    rz += r[i] * p[i]
  }
  for (let round = 0; round < size * 12 && rz > n * 1e-6; round++) {
    let pq = 0
    for (let i = 0, k = 0; i < n; i++, k += 4) {
      q[i] = spokes[i] * p[i] - p[near[k]] - p[near[k + 1]] - p[near[k + 2]] - p[near[k + 3]]
      pq += p[i] * q[i]
    }
    const a = rz / pq
    let next = 0
    for (let i = 0; i < n; i++) {
      u[i] += a * p[i]
      r[i] -= a * q[i]
      next += (r[i] * r[i]) / spokes[i]
    }
    const b = next / rz
    for (let i = 0; i < n; i++) p[i] = r[i] / spokes[i] + b * p[i]
    rz = next
  }
  const out = new Float32Array(size * size)
  let most = 0
  for (let i = 0; i < cut.length; i++) {
    const at = slot[i]
    guess[i] = at < 0 ? 0 : u[at]
    if (at < 0) continue
    // Everything arriving from heavier neighbors, plus the square's own weight.
    let load = 1
    for (let s = at * 4; s < at * 4 + 4; s++) if (near[s] < n) load += Math.max(0, u[near[s]] - u[at])
    out[i] = load
    most = Math.max(most, load)
  }
  return { loads: out, most }
}

/** Cuts holes at random, undoing any that would loosen, thin out or overload the sheet. */
export class Cutout implements Simulation {
  readonly config: CutoutConfig
  readonly cut: Uint8Array
  /** The hole being cut, or null between holes. */
  current: Hole | null = null
  count = 0
  refused = 0
  removed = 0
  load: Float32Array
  /** Heaviest load, compared to the uncut sheet. */
  strain = 1
  /** Heaviest load on the uncut sheet, used as the yardstick. */
  readonly solidMost: number
  private guess: Float64Array
  private random: () => number
  private misses = 0

  constructor(config: CutoutConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    const { size, held } = config
    this.cut = new Uint8Array(size * size)
    this.guess = new Float64Array(size * size)
    const solid = loads(this.cut, size, held, this.guess)
    this.load = solid.loads
    this.solidMost = solid.most
  }
  get finished() {
    return !this.current && (this.misses >= 40 || (this.removed / this.cut.length) * 100 >= this.config.amount)
  }

  private block(x: number, y: number, w: number, h: number) {
    return Array.from({ length: w * h }, (_, i) => (y + Math.floor(i / w)) * this.config.size + x + (i % w))
  }
  /** Tries to cut a block for the current hole. Leaves the sheet as it was if that breaks a rule. */
  private carve(hole: Hole, x: number, y: number, w: number, h: number) {
    const { size, bar } = this.config
    if (x < bar || y < bar || x + w > size - bar || y + h > size - bar) return false
    const fresh = this.block(x, y, w, h).filter((i) => !this.cut[i])
    if (!fresh.length) return false
    // Keep a full strip between this hole and the others.
    const own = new Set(hole.squares)
    for (let ny = y - bar; ny < y + h + bar; ny++)
      for (let nx = x - bar; nx < x + w + bar; nx++) if (this.cut[ny * size + nx] && !own.has(ny * size + nx)) return false
    for (const i of fresh) this.cut[i] = 1
    if (!holdsTogether(this.cut, size, bar)) {
      for (const i of fresh) this.cut[i] = 0
      return false
    }
    hole.squares.push(...fresh)
    this.removed += fresh.length
    return true
  }

  private begin() {
    const { size, cut } = this.config
    for (let attempt = 0; attempt < 60; attempt++) {
      const [x, y] = [Math.floor(this.random() * size), Math.floor(this.random() * size)]
      const hole: Hole = { squares: [], x, y, direction: Math.floor(this.random() * 4), w: cut, h: cut, length: 1 }
      if (this.carve(hole, x, y, cut, cut)) return hole
    }
    return null
  }
  /** Makes the hole one cut longer. False once it can't go on. */
  private extend(hole: Hole) {
    const { holes, cut, longest, size } = this.config
    if (hole.length >= longest) return false
    hole.length++
    if (holes === 'blocks') {
      const first = Math.floor(this.random() * 4)
      for (let n = 0; n < 4; n++) {
        const [dx, dy] = SIDES[(first + n) % 4]
        const [x, y] = [dx > 0 ? hole.x + hole.w : dx < 0 ? hole.x - 1 : hole.x, dy > 0 ? hole.y + hole.h : dy < 0 ? hole.y - 1 : hole.y]
        if (!this.carve(hole, x, y, dx ? 1 : hole.w, dy ? 1 : hole.h)) continue
        if (dx) (hole.w++, (hole.x = Math.min(hole.x, x)))
        else (hole.h++, (hole.y = Math.min(hole.y, y)))
        return true
      }
      return false
    }
    if (holes === 'blobs') {
      for (let attempt = 0; attempt < 12; attempt++) {
        const from = hole.squares[Math.floor(this.random() * hole.squares.length)]
        const [dx, dy] = SIDES[Math.floor(this.random() * 4)]
        if (this.carve(hole, (from % size) + dx, Math.floor(from / size) + dy, cut, cut)) return true
      }
      return false
    }
    const turns = holes === 'slots' ? [0] : this.random() < 0.15 ? [1, 3, 0] : this.random() < 0.5 ? [0, 1, 3] : [0, 3, 1]
    for (const turn of turns) {
      const direction = (hole.direction + turn) % 4
      const [dx, dy] = SIDES[direction]
      if (!this.carve(hole, hole.x + dx, hole.y + dy, cut, cut)) continue
      Object.assign(hole, { direction, x: hole.x + dx, y: hole.y + dy })
      return true
    }
    return false
  }

  step() {
    if (this.finished) return
    if (!this.current) {
      this.current = this.begin()
      if (!this.current) this.misses = 40
      return
    }
    if (this.extend(this.current)) return
    // The hole is done. Keep it only if it's a decent size and nothing is overloaded.
    const { squares } = this.current
    this.current = null
    const before = this.guess.slice()
    const decent = squares.length >= this.config.cut ** 2 * 3
    const result = decent ? loads(this.cut, this.config.size, this.config.held, this.guess) : null
    if (result && result.most <= this.solidMost * this.config.limit) {
      this.load = result.loads
      this.strain = result.most / this.solidMost
      this.count++
      this.misses = 0
      return
    }
    for (const i of squares) this.cut[i] = 0
    this.removed -= squares.length
    this.guess = before
    this.misses++
    if (decent) this.refused++
  }
}
