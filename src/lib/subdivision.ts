import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type SubdivisionConfig = {
  size: number
  /** Stop at this many pieces. */
  pieces: number
  /** Shortest side a piece may have, in squares. */
  smallest: number
  /** 0 always cuts down the middle, 100 cuts anywhere it can. */
  uneven: number
  /** Which piece gets cut next. */
  order: 'largest' | 'random'
  /** Cut across the longer side, or either way at random. */
  cut: 'longest' | 'random'
  seed: number
}
export type Piece = { x: number; y: number; w: number; h: number }

/** Cuts one rectangle in two, over and over. Each cut leaves a wall one square thick. */
export class Subdivision implements Simulation {
  readonly config: SubdivisionConfig
  readonly pieces: Piece[]
  /** The wall made by the latest cut. */
  latest: Piece | null = null
  private random: () => number

  constructor(config: SubdivisionConfig) {
    this.config = config
    this.random = createRandom(config.seed)
    this.pieces = [{ x: 0, y: 0, w: config.size, h: config.size }]
  }

  private fits(length: number) {
    return length >= this.config.smallest * 2 + 1
  }
  private get cuttable() {
    return this.pieces.filter((p) => this.fits(p.w) || this.fits(p.h))
  }
  get finished() {
    return this.pieces.length >= this.config.pieces || this.cuttable.length === 0
  }

  step() {
    if (this.finished) return
    const { order, cut, smallest, uneven } = this.config
    const options = this.cuttable
    const piece =
      order === 'random'
        ? options[Math.floor(this.random() * options.length)]
        : options.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a))
    let upright = piece.w === piece.h ? this.random() < 0.5 : piece.w > piece.h
    if (cut === 'random' && this.fits(piece.w) && this.fits(piece.h)) upright = this.random() < 0.5

    const length = upright ? piece.w : piece.h
    const middle = (length - 1) / 2
    const drift = (this.random() * 2 - 1) * (uneven / 100) * (middle - smallest)
    const at = Math.min(length - smallest - 1, Math.max(smallest, Math.round(middle + drift)))
    const { x, y, w, h } = piece
    const [a, b, wall]: Piece[] = upright
      ? [{ x, y, w: at, h }, { x: x + at + 1, y, w: w - at - 1, h }, { x: x + at, y, w: 1, h }]
      : [{ x, y, w, h: at }, { x, y: y + at + 1, w, h: h - at - 1 }, { x, y: y + at, w, h: 1 }]
    this.pieces.splice(this.pieces.indexOf(piece), 1, a, b)
    this.latest = wall
  }

  /** Area of each square's piece, or 0 for a wall. */
  areas() {
    const { size } = this.config
    const map = new Uint16Array(size * size)
    for (const { x, y, w, h } of this.pieces)
      for (let dy = 0; dy < h; dy++) map.fill(w * h, (y + dy) * size + x, (y + dy) * size + x + w)
    return map
  }
}
