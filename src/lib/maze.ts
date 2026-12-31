import { shuffled } from './grid.ts'
import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type MazeMethod = 'dig' | 'spread' | 'join' | 'wander' | 'divide' | 'lean'
export type MazeConfig = {
  size: number
  method: MazeMethod
  /** Percent of dead ends that get opened up into loops. */
  loops: number
  seed: number
}
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const

/** Builds a maze with one of six methods. Rooms sit on odd squares, with walls between them. */
export class Maze implements Simulation {
  readonly config: MazeConfig
  /** Rooms along each side. */
  readonly rooms: number
  /** Squares along each side: always odd, so walls close the edge. */
  readonly side: number
  /** 1 for open squares, 0 for walls. */
  readonly open: Uint8Array
  /** Squares being worked on but not settled yet. */
  readonly working = new Set<number>()
  /** Where the latest change happened, or -1. */
  latest = -1
  steps = 0
  /** Filled in once the maze is done: the way between two far apart rooms. */
  route: number[] = []
  private random: () => number
  private next: () => boolean
  private built = false

  constructor(config: MazeConfig) {
    this.config = config
    this.rooms = Math.max(2, Math.floor((config.size - 1) / 2))
    this.side = this.rooms * 2 + 1
    this.open = new Uint8Array(this.side ** 2)
    this.random = createRandom(config.seed)
    this.next = { dig: () => this.dig(), spread: () => this.spread(), join: () => this.join(), wander: () => this.wander(), divide: () => this.divide(), lean: () => this.lean() }[config.method]()
  }
  get finished() {
    return this.built
  }
  step() {
    if (this.built) return
    this.steps++
    if (this.next()) return
    this.built = true
    this.latest = -1
    this.working.clear()
    this.openDeadEnds()
    const far = this.walkFrom(this.square(0)).far
    const { far: goal, from } = this.walkFrom(far)
    for (let at = goal; at !== -1; at = from[at]) this.route.push(at)
  }

  /** The grid square of a room. */
  private square(room: number) {
    return (Math.floor(room / this.rooms) * 2 + 1) * this.side + (room % this.rooms) * 2 + 1
  }
  private isOpen(room: number) {
    return this.open[this.square(room)] === 1
  }
  private neighbors(room: number) {
    const [x, y] = [room % this.rooms, Math.floor(room / this.rooms)]
    return SIDES.flatMap(([dx, dy]) => (x + dx >= 0 && y + dy >= 0 && x + dx < this.rooms && y + dy < this.rooms ? [(y + dy) * this.rooms + x + dx] : []))
  }
  /** Opens two rooms and the wall between them. */
  private link(a: number, b: number) {
    const [from, to] = [this.square(a), this.square(b)]
    this.open[from] = this.open[to] = this.open[(from + to) / 2] = 1
    this.latest = to
  }
  private pick<T>(items: T[]) {
    return items[Math.floor(this.random() * items.length)]
  }
  private anyRoom() {
    return Math.floor(this.random() * this.rooms ** 2)
  }

  // Each method sets itself up, then returns a function that makes one move and
  // says whether there is more to do.

  /** Depth-first search: dig until stuck, then back up. */
  private dig() {
    const stack = [this.anyRoom()]
    this.open[this.square(stack[0])] = 1
    this.working.add(this.square(stack[0]))
    return () => {
      const room = stack.at(-1)
      if (room === undefined) return false
      const choices = this.neighbors(room).filter((n) => !this.isOpen(n))
      if (choices.length) {
        const to = this.pick(choices)
        this.link(room, to)
        stack.push(to)
        this.working.add((this.square(room) + this.square(to)) / 2).add(this.square(to))
        return true
      }
      stack.pop()
      const back = stack.at(-1)
      this.working.delete(this.square(room))
      if (back === undefined) return false
      this.working.delete((this.square(room) + this.square(back)) / 2)
      this.latest = this.square(back)
      return true
    }
  }
  /** Prim's algorithm: keep adding a random room from the edge. */
  private spread() {
    const edge: number[] = []
    const settle = (room: number) => {
      this.working.delete(this.square(room))
      for (const n of this.neighbors(room))
        if (!this.isOpen(n) && !this.working.has(this.square(n))) edge.push(n), this.working.add(this.square(n))
    }
    const start = this.anyRoom()
    this.open[this.square(start)] = 1
    settle(start)
    return () => {
      if (!edge.length) return false
      const i = Math.floor(this.random() * edge.length)
      const room = edge[i]
      edge[i] = edge.at(-1)!
      edge.pop()
      this.link(this.pick(this.neighbors(room).filter((n) => this.isOpen(n))), room)
      settle(room)
      return true
    }
  }
  /** Kruskal's algorithm: knock out random walls between separate areas. */
  private join() {
    const walls = shuffled(
      Array.from({ length: this.rooms ** 2 }, (_, room) => this.neighbors(room).filter((n) => n > room).map((n) => [room, n] as const)).flat(),
      this.random,
    )
    const group = Array.from({ length: this.rooms ** 2 }, (_, i) => i)
    const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])))
    return () => {
      for (let wall = walls.pop(); wall; wall = walls.pop()) {
        const [a, b] = wall
        if (find(a) === find(b)) continue
        group[find(a)] = find(b)
        this.link(a, b)
        return true
      }
      return false
    }
  }
  /** Wilson's algorithm: wander until the maze is found, erasing any loops on the way. */
  private wander() {
    const waiting = shuffled(Array.from({ length: this.rooms ** 2 }, (_, i) => i), this.random)
    this.open[this.square(waiting.pop()!)] = 1
    let path: number[] = []
    const show = () => {
      this.working.clear()
      path.forEach((room, i) => {
        this.working.add(this.square(room))
        if (i) this.working.add((this.square(room) + this.square(path[i - 1])) / 2)
      })
    }
    return () => {
      if (!path.length) {
        while (waiting.length && this.isOpen(waiting.at(-1)!)) waiting.pop()
        if (!waiting.length) return false
        path = [waiting.pop()!]
      } else {
        const to = this.pick(this.neighbors(path.at(-1)!))
        const met = path.indexOf(to)
        if (met >= 0) path.length = met + 1
        else path.push(to)
        if (this.isOpen(to)) {
          for (let i = 1; i < path.length; i++) this.link(path[i - 1], path[i])
          path = []
        }
      }
      if (path.length) this.latest = this.square(path.at(-1)!)
      show()
      return true
    }
  }
  /** Recursive division: start empty, and keep adding walls with one gap. */
  private divide() {
    const { side } = this
    for (let y = 1; y < side - 1; y++) for (let x = 1; x < side - 1; x++) this.open[y * side + x] = 1
    const areas = [{ x: 0, y: 0, w: this.rooms, h: this.rooms }]
    return () => {
      const area = areas.pop()
      if (!area) return false
      const { x, y, w, h } = area
      const across = w === h ? this.random() < 0.5 : h > w
      const [long, short] = across ? [w, h] : [h, w]
      const cut = 1 + Math.floor(this.random() * (short - 1))
      const gap = Math.floor(this.random() * long)
      this.working.clear()
      for (let i = 0; i < long * 2 - 1; i++) {
        if (i === gap * 2) continue
        const [sx, sy] = across ? [x * 2 + 1 + i, (y + cut) * 2] : [(x + cut) * 2, y * 2 + 1 + i]
        this.open[sy * side + sx] = 0
        this.working.add(sy * side + sx)
      }
      const parts = across ? [{ x, y, w, h: cut }, { x, y: y + cut, w, h: h - cut }] : [{ x, y, w: cut, h }, { x: x + cut, y, w: w - cut, h }]
      areas.push(...parts.filter((p) => p.w > 1 && p.h > 1))
      return areas.length > 0
    }
  }
  /** Binary tree: every room opens either up or left. */
  private lean() {
    let room = 0
    this.open[this.square(0)] = 1
    return () => {
      if (++room >= this.rooms ** 2) return false
      this.link(this.pick(this.neighbors(room).filter((n) => n < room)), room)
      return true
    }
  }

  private exits(room: number) {
    return this.neighbors(room).filter((n) => this.open[(this.square(room) + this.square(n)) / 2])
  }
  get deadEnds() {
    let count = 0
    for (let room = 0; room < this.rooms ** 2; room++) if (this.isOpen(room) && this.exits(room).length === 1) count++
    return count
  }
  private openDeadEnds() {
    for (const room of shuffled(Array.from({ length: this.rooms ** 2 }, (_, i) => i), this.random)) {
      if (this.exits(room).length !== 1 || this.random() * 100 >= this.config.loops) continue
      const exits = this.exits(room)
      this.link(room, this.pick(this.neighbors(room).filter((n) => !exits.includes(n))))
    }
    this.latest = -1
  }
  /** Measures steps from one square to everywhere else. */
  walkFrom(start: number) {
    const from = new Int32Array(this.side ** 2).fill(-2)
    from[start] = -1
    const queue = [start]
    for (const at of queue)
      for (const to of [at - this.side, at + 1, at + this.side, at - 1])
        if (this.open[to] && from[to] === -2) (from[to] = at), queue.push(to)
    return { far: queue.at(-1)!, from, reached: queue.length }
  }
}
