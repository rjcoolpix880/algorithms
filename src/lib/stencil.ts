import { eachOnLine } from './grid.ts'
import type { Simulation } from './simulation.ts'

export type StencilConfig = {
  size: number
  /** Width of each bridge, in squares. */
  width: number
  /** Fewest bridges for every loose piece. */
  least: number
  /** Most weight for each square of bridge width. */
  limit: number
  /** Loose pieces smaller than this are left to fall out. */
  crumbs: number
}
export type Piece = { area: number; edge: number[]; extent: number; bridges: Bridge[]; full: boolean }
/** `from` is on the piece being held, `to` is on the one holding it. */
export type Bridge = { from: number; to: number; holder: number; squares: number[] }

/** Finds pieces that would fall out of a stencil and ties them back with bridges. */
export class Stencil implements Simulation {
  readonly config: StencilConfig
  readonly cut: Uint8Array
  /** Which piece each square belongs to. 0 is the sheet, -1 is a hole or a bridge. */
  readonly owner: Int32Array
  readonly pieces: Piece[] = []
  /** 1 where a bridge was added. */
  readonly bridged: Uint8Array
  /** Pieces that are held, in the order they were tied on. */
  readonly held: number[] = [0]
  latest: Bridge | null = null
  private loose = new Set<number>()

  constructor(design: Uint8Array, config: StencilConfig) {
    this.config = config
    const { size, width, crumbs } = config
    const border = Math.max(2, width)
    this.cut = design.map((c, i) => {
      const [x, y] = [i % size, Math.floor(i / size)]
      return c && x >= border && y >= border && x < size - border && y < size - border ? 1 : 0
    })
    this.owner = new Int32Array(size * size).fill(-1)
    this.bridged = new Uint8Array(size * size)
    // Flood fill each piece. The first one starts in the corner, so it's the sheet itself.
    for (let i = 0; i < this.cut.length; i++) {
      if (this.cut[i] || this.owner[i] >= 0) continue
      const id = this.pieces.length
      const squares = [i]
      this.owner[i] = id
      for (const at of squares) for (const to of this.around(at)) if (!this.cut[to] && this.owner[to] < 0) (this.owner[to] = id), squares.push(to)
      if (id > 0 && squares.length < crumbs) {
        for (const s of squares) (this.owner[s] = -1), (this.cut[s] = 1)
        continue
      }
      const xs = squares.map((s) => s % size)
      const spread = (values: number[]) => values.reduce((a, b) => Math.max(a, b)) - values.reduce((a, b) => Math.min(a, b)) + 1
      const extent = Math.max(spread(xs), spread(squares.map((s) => Math.floor(s / size))))
      this.pieces.push({ area: squares.length, edge: squares.filter((s) => this.around(s).some((n) => this.cut[n])), extent, bridges: [], full: false })
      if (id) this.loose.add(id)
    }
  }
  private around(i: number) {
    const { size } = this.config
    const x = i % size
    return [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size].filter((n) => n >= 0 && n < size * size)
  }
  get looseCount() {
    return this.loose.size
  }
  isLoose(id: number) {
    return this.loose.has(id)
  }
  get bridgeCount() {
    return this.pieces.reduce((sum, p) => sum + p.bridges.length, 0)
  }

  /** Weight on each bridge of every piece, including whatever hangs from that piece. */
  strains() {
    const total = this.pieces.map((p) => p.area)
    const each = new Float64Array(this.pieces.length)
    for (const id of this.held.slice(1).reverse()) {
      const { bridges } = this.pieces[id]
      const share = total[id] / bridges.length
      each[id] = share / this.config.width
      for (const bridge of bridges) total[bridge.holder] += share
    }
    return each
  }

  /** The shortest gap from a piece to something already held, clear of its other bridges. */
  private shortest(id: number, holders: number[], clear: number) {
    const { size } = this.config
    const piece = this.pieces[id]
    const starts = piece.edge.filter((a) => piece.bridges.every((b) => Math.hypot((a % size) - (b.from % size), Math.floor(a / size) - Math.floor(b.from / size)) >= clear))
    const options: { distance: number; from: number; to: number; holder: number }[] = []
    for (const from of starts) {
      const [x, y] = [from % size, Math.floor(from / size)]
      let best = { distance: Infinity, from, to: -1, holder: 0 }
      for (const holder of holders)
        for (const to of this.pieces[holder].edge) {
          const distance = Math.hypot((to % size) - x, Math.floor(to / size) - y)
          if (distance < best.distance) best = { distance, from, to, holder }
        }
      if (best.to >= 0) options.push(best)
    }
    options.sort((a, b) => a.distance - b.distance)
    // Skip any that would run across another piece.
    return options.find(({ from, to, holder }) => {
      let free = true
      eachOnLine(from % size, Math.floor(from / size), to % size, Math.floor(to / size), (x, y) => {
        const owner = this.owner[y * size + x]
        if (owner >= 0 && owner !== id && owner !== holder) free = false
      })
      return free
    })
  }
  private build(id: number, { from, to, holder }: { from: number; to: number; holder: number }) {
    const { size, width } = this.config
    const squares = new Set<number>()
    const back = Math.floor((width - 1) / 2)
    eachOnLine(from % size, Math.floor(from / size), to % size, Math.floor(to / size), (x, y) => {
      for (let dy = 0; dy < width; dy++)
        for (let dx = 0; dx < width; dx++) {
          const [nx, ny] = [x + dx - back, y + dy - back]
          const i = ny * size + nx
          if (nx >= 0 && ny >= 0 && nx < size && ny < size && this.cut[i]) squares.add(i)
        }
    })
    for (const i of squares) (this.cut[i] = 0), (this.bridged[i] = 1)
    this.latest = { from, to, holder, squares: [...squares] }
    this.pieces[id].bridges.push(this.latest)
  }
  /** Adds one more bridge, as far around from the others as possible. */
  private reinforce(id: number) {
    const holders = this.held.slice(0, this.held.indexOf(id))
    const { extent } = this.pieces[id]
    for (const spacing of [0.8, 0.6, 0.4, 0.25]) {
      const gap = this.shortest(id, holders, Math.max(this.config.width + 1, extent * spacing))
      if (gap) return this.build(id, gap), true
    }
    this.pieces[id].full = true
    return false
  }
  /** The piece most in need of another bridge, or -1. */
  private neediest() {
    const { least, limit } = this.config
    const strains = this.strains()
    let worst = -1
    for (const id of this.held.slice(1)) {
      const piece = this.pieces[id]
      if (piece.full) continue
      if (piece.bridges.length < least) return id
      if (strains[id] > limit && (worst < 0 || strains[id] > strains[worst])) worst = id
    }
    return worst
  }
  get finished() {
    return this.loose.size === 0 && this.neediest() < 0
  }
  step() {
    if (this.loose.size) {
      let best: { id: number; gap: NonNullable<ReturnType<Stencil['shortest']>> } | null = null
      for (const id of this.loose) {
        const gap = this.shortest(id, this.held, 0)
        if (gap && (!best || gap.distance < best.gap.distance)) best = { id, gap }
      }
      if (!best) return this.loose.clear()
      this.build(best.id, best.gap)
      this.loose.delete(best.id)
      this.held.push(best.id)
      return
    }
    for (let id = this.neediest(); id >= 0; id = this.neediest()) if (this.reinforce(id)) return
  }
}
