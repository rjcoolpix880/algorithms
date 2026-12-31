import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type Layout = 'rooms' | 'scatter' | 'maze' | 'trap'
export type Method = 'dijkstra' | 'astar' | 'greedy'
export type MapConfig = {
  size: number
  layout: Layout
  /** Rooms only: the smallest room and the width of each door, in squares. */
  room: number
  door: number
  /** Scatter only: percent of squares that are walls. */
  walls: number
  /** Maze only: percent of extra openings. */
  openings: number
  /** Trap only: how much of the grid the wall spans, as a percent. */
  span: number
  seed: number
}
export const mapDefaults = { room: 6, door: 2, walls: 28, openings: 6, span: 60 }
export type GridMap = { size: number; walls: Uint8Array; start: number; goal: number }

export function makeMap({ size, layout, room, door: opening, walls: percent, openings, span, seed }: MapConfig): GridMap {
  const random = createRandom(seed)
  const pick = (from: number, to: number) => from + Math.floor(random() * (to - from + 1))
  const walls = new Uint8Array(size * size)
  const at = (x: number, y: number) => y * size + x

  if (layout === 'scatter') for (let i = 0; i < walls.length; i++) walls[i] = random() * 100 < percent ? 1 : 0

  if (layout === 'trap') {
    // A cup that opens toward the start, so heading straight for the goal fails.
    const [left, right] = [Math.round(size * 0.35), Math.round(size * 0.65)]
    const [top, bottom] = [Math.round(size * (0.5 - span / 200)), Math.min(size - 1, Math.round(size * (0.5 + span / 200)))]
    for (let x = left; x <= right; x++) walls[at(x, top)] = walls[at(x, bottom)] = 1
    for (let y = top; y <= bottom; y++) walls[at(right, y)] = 1
  }

  if (layout === 'rooms') {
    const smallest = Math.max(3, room)
    const solid = (x: number, y: number) => x < 0 || y < 0 || x >= size || y >= size || walls[at(x, y)] === 1
    const split = (x0: number, y0: number, x1: number, y1: number) => {
      const [w, h] = [x1 - x0 + 1, y1 - y0 + 1]
      const upright = w >= h
      if ((upright ? w : h) < smallest * 2 + 1) return
      for (let tries = 0; tries < 12; tries++) {
        const line = upright ? pick(x0 + smallest, x1 - smallest) : pick(y0 + smallest, y1 - smallest)
        // Both ends have to meet solid wall, never an existing doorway.
        const meets = upright ? solid(line, y0 - 1) && solid(line, y1 + 1) : solid(x0 - 1, line) && solid(x1 + 1, line)
        if (!meets) continue
        const [from, to] = upright ? [y0, y1] : [x0, x1]
        for (let k = from; k <= to; k++) walls[upright ? at(line, k) : at(k, line)] = 1
        const wide = Math.min(opening, to - from + 1)
        const door = pick(from, to - wide + 1)
        for (let k = door; k < door + wide; k++) walls[upright ? at(line, k) : at(k, line)] = 0
        if (upright) split(x0, y0, line - 1, y1), split(line + 1, y0, x1, y1)
        else split(x0, y0, x1, line - 1), split(x0, line + 1, x1, y1)
        return
      }
    }
    split(0, 0, size - 1, size - 1)
  }

  if (layout === 'maze') {
    // Carve corridors between every other square, backtracking at dead ends.
    walls.fill(1)
    const stack = [0]
    walls[0] = 0
    while (stack.length) {
      const here = stack[stack.length - 1]
      const [x, y] = [here % size, Math.floor(here / size)]
      const options = [[0, -2], [0, 2], [-2, 0], [2, 0]].filter(([dx, dy]) => {
        const [nx, ny] = [x + dx, y + dy]
        return nx >= 0 && ny >= 0 && nx < size && ny < size && walls[at(nx, ny)] === 1
      })
      if (!options.length) {
        stack.pop()
        continue
      }
      const [dx, dy] = options[pick(0, options.length - 1)]
      walls[at(x + dx / 2, y + dy / 2)] = 0
      walls[at(x + dx, y + dy)] = 0
      stack.push(at(x + dx, y + dy))
    }
    // A few extra openings, so there is more than one way through.
    for (let y = 0; y < size - 1; y++)
      for (let x = 0; x < size - 1; x++) if ((x + y) % 2 === 1 && random() * 100 < openings) walls[at(x, y)] = 0
  }

  const inset = Math.round(size * 0.08)
  const far = size - 1 - inset
  const middle = Math.floor(size / 2)
  const [startAt, goalAt] = layout === 'trap' ? [[inset, middle], [far, middle]] : [[inset, far], [far, inset]]
  const nearestOpen = ([tx, ty]: number[], not = -1) => {
    let best = 0
    let distance = Infinity
    for (let i = 0; i < walls.length; i++) {
      const d = Math.hypot((i % size) - tx, Math.floor(i / size) - ty)
      if (!walls[i] && i !== not && d < distance) (distance = d), (best = i)
    }
    return best
  }
  const start = nearestOpen(startAt)
  return { size, walls, start, goal: nearestOpen(goalAt, start) }
}

type Entry = { index: number; priority: number; left: number }
const before = (a: Entry, b: Entry) => a.priority < b.priority || (a.priority === b.priority && a.left < b.left)

/** Binary heap: always hands back the most promising square first. */
class Frontier {
  private items: Entry[] = []
  push(entry: Entry) {
    const { items } = this
    let i = items.push(entry) - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (!before(entry, items[parent])) break
      items[i] = items[parent]
      i = parent
    }
    items[i] = entry
  }
  pop(): Entry | undefined {
    const { items } = this
    const top = items[0]
    const last = items.pop()
    if (!last || !items.length) return top
    let i = 0
    for (;;) {
      let child = i * 2 + 1
      if (child >= items.length) break
      if (child + 1 < items.length && before(items[child + 1], items[child])) child++
      if (!before(items[child], last)) break
      items[i] = items[child]
      i = child
    }
    items[i] = last
    return top
  }
}

export class PathSearch implements Simulation {
  readonly map: GridMap
  readonly method: Method
  readonly diagonal: boolean
  /** 0 = untouched, 1 = waiting to be searched, 2 = searched. */
  readonly state: Uint8Array
  readonly cost: Float64Array
  /** Squares from start to goal, once found. */
  route: number[] = []
  /** How much of the route has been drawn so far. */
  shown = 0
  searched = 0
  failed = false
  private parent: Int32Array
  private frontier = new Frontier()

  constructor(map: GridMap, method: Method, diagonal: boolean) {
    this.map = map
    this.method = method
    this.diagonal = diagonal
    const n = map.walls.length
    this.state = new Uint8Array(n)
    this.cost = new Float64Array(n).fill(Infinity)
    this.parent = new Int32Array(n).fill(-1)
    this.cost[map.start] = 0
    this.state[map.start] = 1
    this.add(map.start)
  }

  get found() {
    return this.route.length > 0
  }
  get finished() {
    return this.failed || (this.found && this.shown >= this.route.length)
  }
  get length() {
    return this.found ? this.cost[this.map.goal] : 0
  }

  /** The shortest it could possibly be from here, ignoring walls. */
  private distanceLeft(i: number) {
    const { size, goal } = this.map
    const dx = Math.abs((i % size) - (goal % size))
    const dy = Math.abs(Math.floor(i / size) - Math.floor(goal / size))
    return this.diagonal ? Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy) : dx + dy
  }

  private add(index: number) {
    const left = this.distanceLeft(index)
    const priority = { dijkstra: this.cost[index], astar: this.cost[index] + left, greedy: left }[this.method]
    this.frontier.push({ index, priority, left })
  }

  step() {
    if (this.finished) return
    if (this.found) {
      this.shown++
      return
    }
    let next = this.frontier.pop()
    // A square can be queued twice if a shorter way in turned up. Skip the leftovers.
    while (next && this.state[next.index] === 2) next = this.frontier.pop()
    if (!next) {
      this.failed = true
      return
    }
    const here = next.index
    this.state[here] = 2
    this.searched++
    if (here === this.map.goal) {
      for (let i = here; i !== -1; i = this.parent[i]) this.route.unshift(i)
      return
    }
    const { size, walls } = this.map
    const [x, y] = [here % size, Math.floor(here / size)]
    const open = (nx: number, ny: number) => nx >= 0 && ny >= 0 && nx < size && ny < size && !walls[ny * size + nx]
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const slanted = dx !== 0 && dy !== 0
        if ((dx === 0 && dy === 0) || (slanted && !this.diagonal) || !open(x + dx, y + dy)) continue
        // No squeezing diagonally past the corner of a wall.
        if (slanted && !(open(x + dx, y) && open(x, y + dy))) continue
        const there = (y + dy) * size + x + dx
        const cost = this.cost[here] + (slanted ? Math.SQRT2 : 1)
        const better = this.method === 'greedy' ? this.state[there] === 0 : cost < this.cost[there] - 1e-9
        if (this.state[there] === 2 || !better) continue
        this.cost[there] = cost
        this.parent[there] = here
        this.state[there] = 1
        this.add(there)
      }
  }
}

/** Runs a search to the end in one go. */
export function solve(map: GridMap, method: Method, diagonal: boolean) {
  const search = new PathSearch(map, method, diagonal)
  while (!search.finished) search.step()
  return search
}
