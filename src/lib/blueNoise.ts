import { createRandom } from './random.ts'

export type BlueNoiseConfig = {
  size: number
  /** Percent of squares that hold a dot. */
  density: number
  /** How far each dot's influence spreads, in squares (Gaussian sigma). */
  reach: number
  seed: number
}

export type BlueNoiseRun = {
  size: number
  /** Purely random starting dots, 1 = dot. */
  start: Uint8Array
  /** The dots once every move has been made. */
  end: Uint8Array
  /** Flat list of moves: [from, to, from, to, ...]. */
  moves: Int32Array
}

/** Gaussian falloff along one axis of a grid whose edges wrap around. */
function wrappedGaussian(size: number, sigma: number): Float64Array {
  return Float64Array.from({ length: size }, (_, i) => {
    const d = Math.min(i, size - i)
    return Math.exp(-(d * d) / (2 * sigma * sigma))
  })
}

/**
 * Phase 1 of the void-and-cluster algorithm. Starts from random dots, then keeps
 * moving the most crowded dot into the emptiest spot until no move helps.
 */
export function runBlueNoise({ size, density, reach, seed }: BlueNoiseConfig): BlueNoiseRun {
  const random = createRandom(seed)
  const n = size * size
  const count = Math.round((n * density) / 100)

  // Shuffle just far enough to pick `count` distinct squares.
  const order = Int32Array.from({ length: n }, (_, i) => i)
  const start = new Uint8Array(n)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (n - i))
    const picked = order[j]
    order[j] = order[i]
    order[i] = picked
    start[picked] = 1
  }

  const falloff = wrappedGaussian(size, reach)
  // Tiny per-square offsets break ties randomly rather than always top-left.
  const crowding = Float64Array.from({ length: n }, () => random() * 1e-9)
  const spread = (index: number, sign: number) => {
    const cx = index % size
    const cy = (index - cx) / size
    for (let y = 0, i = 0; y < size; y++) {
      const fy = falloff[Math.abs(y - cy)] * sign
      if (fy > -1e-14 && fy < 1e-14) {
        i += size
        continue
      }
      for (let x = 0; x < size; x++, i++) crowding[i] += fy * falloff[Math.abs(x - cx)]
    }
  }
  for (let i = 0; i < n; i++) if (start[i]) spread(i, 1)

  const dots = start.slice()
  const moves: number[] = []
  const maxMoves = n
  while (count > 0 && count < n && moves.length < maxMoves * 2) {
    let from = -1
    let most = -Infinity
    for (let i = 0; i < n; i++) if (dots[i] && crowding[i] > most) (most = crowding[i]), (from = i)
    dots[from] = 0
    spread(from, -1)

    let to = -1
    let least = Infinity
    for (let i = 0; i < n; i++) if (!dots[i] && crowding[i] < least) (least = crowding[i]), (to = i)
    dots[to] = 1
    spread(to, 1)

    // The emptiest spot is the one just vacated: nothing left to improve.
    if (to === from) break
    moves.push(from, to)
  }
  return { size, start, end: dots, moves: Int32Array.from(moves) }
}

/** The dots after the first `count` moves. */
export function dotsAfter(run: BlueNoiseRun, count: number): Uint8Array {
  const dots = run.start.slice()
  for (let i = 0; i < count; i++) {
    dots[run.moves[i * 2]] = 0
    dots[run.moves[i * 2 + 1]] = 1
  }
  return dots
}

/** Blurred dots, scaled 0..1: how crowded each square is. */
export function crowdingMap(dots: Uint8Array, size: number, reach: number): Float32Array {
  const kernel = wrappedGaussian(size, reach)
  const radius = Math.min(Math.ceil(reach * 3), Math.floor(size / 2) - 1)
  const across = new Float32Array(size * size)
  const out = new Float32Array(size * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!dots[y * size + x]) continue
      for (let d = -radius; d <= radius; d++) across[y * size + ((x + d + size) % size)] += kernel[Math.abs(d)]
    }
  let max = 0
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let sum = 0
      for (let d = -radius; d <= radius; d++) sum += across[((y + d + size) % size) * size + x] * kernel[Math.abs(d)]
      out[y * size + x] = sum
      if (sum > max) max = sum
    }
  if (max > 0) for (let i = 0; i < out.length; i++) out[i] /= max
  return out
}

export type SpacingStats = {
  /** Percent of dots sharing a side with another dot. Corners are unavoidable when dense. */
  touching: number
  /** Distance from the emptiest square to its nearest dot, in squares. */
  biggestGap: number
}

const offsetsBySize = new Map<number, Int16Array>()
/** Every offset in a wrapping grid, nearest first, as [dx, dy, ...]. */
function nearestOffsets(size: number): Int16Array {
  let cached = offsetsBySize.get(size)
  if (!cached) {
    const half = Math.floor(size / 2)
    const list: [number, number][] = []
    for (let y = -half; y <= half; y++) for (let x = -half; x <= half; x++) list.push([x, y])
    list.sort((a, b) => a[0] ** 2 + a[1] ** 2 - (b[0] ** 2 + b[1] ** 2))
    cached = Int16Array.from(list.flat())
    offsetsBySize.set(size, cached)
  }
  return cached
}

export function measureSpacing(dots: Uint8Array, size: number): SpacingStats {
  const offsets = nearestOffsets(size)
  let total = 0
  let touching = 0
  let gap = 0
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const isDot = dots[y * size + x] === 1
      if (isDot) total++
      // For a dot, skip offset 0 (itself) and look only at the 4 squares sharing a side.
      for (let i = isDot ? 2 : 0; i < offsets.length; i += 2) {
        if (isDot && i >= 10) break
        const nx = (x + offsets[i] + size) % size
        const ny = (y + offsets[i + 1] + size) % size
        if (!dots[ny * size + nx]) continue
        if (isDot) touching++
        else gap = Math.max(gap, Math.hypot(offsets[i], offsets[i + 1]))
        break
      }
    }
  return { touching: total ? (touching / total) * 100 : 0, biggestGap: gap }
}
