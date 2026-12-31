import type { GridMap } from './pathfinding.ts'
import type { Simulation } from './simulation.ts'

export type SightConfig = {
  /** Lines sent out over a full circle. */
  rays: number
  /** Width of the view, in degrees. */
  view: number
  /** Direction faced, in degrees. 0 is right, 90 is up. */
  facing: number
  /** How far can be seen, in squares. */
  reach: number
}

/** Follows a line square by square until it hits a wall. Returns where it ended. */
export function castRay(map: GridMap, x: number, y: number, angle: number, reach: number, visit: (index: number) => void) {
  const { size, walls } = map
  const dx = Math.cos(angle)
  const dy = -Math.sin(angle)
  let cx = Math.floor(x)
  let cy = Math.floor(y)
  const [sx, sy] = [Math.sign(dx), Math.sign(dy)]
  // Distance along the line to the next vertical and horizontal grid line.
  const gapX = sx === 0 ? Infinity : Math.abs(1 / dx)
  const gapY = sy === 0 ? Infinity : Math.abs(1 / dy)
  let nextX = sx === 0 ? Infinity : (sx > 0 ? cx + 1 - x : x - cx) * gapX
  let nextY = sy === 0 ? Infinity : (sy > 0 ? cy + 1 - y : y - cy) * gapY
  let distance = 0
  while (distance <= reach && cx >= 0 && cy >= 0 && cx < size && cy < size && !walls[cy * size + cx]) {
    visit(cy * size + cx)
    if (nextX < nextY) (distance = nextX), (nextX += gapX), (cx += sx)
    else (distance = nextY), (nextY += gapY), (cy += sy)
  }
  const length = Math.min(distance, reach)
  return { x: x + dx * length, y: y + dy * length }
}

/** A spot with a good view: the best of a sample spread over the map. */
export function goodSpot(map: GridMap, sample = 500) {
  const open = [...map.walls.keys()].filter((i) => !map.walls[i])
  const every = Math.max(1, Math.floor(open.length / sample))
  let best = { spot: map.start, count: -1 }
  for (let i = 0; i < open.length; i += every) {
    const sight = new Sight(map, open[i], { rays: 90, view: 360, facing: 0, reach: Infinity })
    sight.moveTo(open[i])
    if (sight.count > best.count) best = { spot: open[i], count: sight.count }
  }
  return best.spot
}

/** Sweeps lines around one spot to find everything visible from it. */
export class Sight implements Simulation {
  readonly map: GridMap
  readonly config: SightConfig
  spot: number
  seen: Uint8Array
  /** Ends of the lines sent so far. */
  ends: { x: number; y: number }[] = []
  readonly total: number

  constructor(map: GridMap, spot: number, config: SightConfig) {
    this.map = map
    this.config = config
    this.spot = spot
    this.seen = new Uint8Array(map.walls.length)
    this.total = Math.max(1, Math.round((config.rays * config.view) / 360))
  }
  get finished() {
    return this.ends.length >= this.total
  }
  get count() {
    return this.seen.reduce((a, b) => a + b, 0)
  }
  step() {
    if (this.finished) return
    const { view, facing, reach } = this.config
    // Spread evenly. A partial view starts at one edge and sweeps to the other.
    const along = view === 360 ? this.ends.length / this.total : (this.ends.length + 0.5) / this.total
    const angle = ((facing + view / 2 - along * view) * Math.PI) / 180
    const { size } = this.map
    const [x, y] = [(this.spot % size) + 0.5, Math.floor(this.spot / size) + 0.5]
    this.ends.push(castRay(this.map, x, y, angle, reach, (i) => (this.seen[i] = 1)))
  }
  /** Moves the viewer and looks everywhere at once. */
  moveTo(spot: number) {
    if (this.map.walls[spot]) return
    this.spot = spot
    this.seen = new Uint8Array(this.seen.length)
    this.ends = []
    while (!this.finished) this.step()
  }
}

/** Repeats the search from every open square, counting how much each one sees. */
export class SightMap implements Simulation {
  readonly map: GridMap
  readonly reach: number
  readonly counts: Uint16Array
  readonly open: number[]
  done = 0
  most = 0
  private stamp: Int32Array

  constructor(map: GridMap, reach: number) {
    this.map = map
    this.reach = reach
    this.counts = new Uint16Array(map.walls.length)
    this.stamp = new Int32Array(map.walls.length).fill(-1)
    this.open = [...map.walls.keys()].filter((i) => !map.walls[i])
  }
  get finished() {
    return this.done >= this.open.length
  }
  step() {
    if (this.finished) return
    const spot = this.open[this.done]
    const { size } = this.map
    const [x, y] = [(spot % size) + 0.5, Math.floor(spot / size) + 0.5]
    let count = 0
    for (let ray = 0; ray < 180; ray++)
      castRay(this.map, x, y, (ray * Math.PI) / 90, this.reach, (i) => {
        if (this.stamp[i] !== spot) (this.stamp[i] = spot), count++
      })
    this.counts[spot] = count
    this.most = Math.max(this.most, count)
    this.done++
  }
}
