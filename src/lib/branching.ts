import { insideShape, type Shape } from './grid.ts'
import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type BranchingConfig = {
  size: number
  food: number
  /** How far away food can pull on a branch, in squares. */
  reach: number
  /** Food this close to a branch gets used up, in squares. */
  eat: number
  from: 'bottom' | 'center' | 'corners'
  /** Food is only scattered inside this shape. */
  shape: Shape
  seed: number
}
export type Joint = { x: number; y: number; parent: number }
/** Food remembers its closest joint, so each step only has to check new ones. */
type Food = { x: number; y: number; joint: number; distance: number }

/** The space colonization algorithm: branches grow toward nearby food until it runs out. */
export class Branching implements Simulation {
  readonly config: BranchingConfig
  readonly joints: Joint[] = []
  food: Food[]
  private stuck = false
  private taken = new Set<string>()

  constructor(config: BranchingConfig) {
    this.config = config
    const random = createRandom(config.seed)
    const { size } = config
    this.food = []
    while (this.food.length < config.food) {
      const [x, y] = [random() * size, random() * size]
      if (insideShape(config.shape, x / size, y / size)) this.food.push({ x, y, joint: 0, distance: Infinity })
    }
    const starts = {
      bottom: [[size / 2, size - 0.5]],
      center: [[size / 2, size / 2]],
      corners: [[0.5, 0.5], [size - 0.5, 0.5], [0.5, size - 0.5], [size - 0.5, size - 0.5]],
    }[config.from]
    for (const [x, y] of starts) this.add(x, y, -1)
    this.notice(0)
  }

  get finished() {
    return this.food.length === 0 || this.stuck
  }

  private add(x: number, y: number, parent: number) {
    const key = `${Math.round(x * 5)},${Math.round(y * 5)}`
    if (this.taken.has(key)) return false
    this.taken.add(key)
    this.joints.push({ x, y, parent })
    return true
  }
  /** Updates every piece of food for the new joints, and removes any that got eaten. */
  private notice(firstNew: number) {
    for (const f of this.food)
      for (let i = firstNew; i < this.joints.length; i++) {
        const d = Math.hypot(f.x - this.joints[i].x, f.y - this.joints[i].y)
        if (d < f.distance) (f.distance = d), (f.joint = i)
      }
    this.food = this.food.filter((f) => f.distance > this.config.eat)
  }

  step() {
    if (this.finished) return
    const pulls = new Map<number, { x: number; y: number }>()
    for (const f of this.food) {
      if (f.distance > this.config.reach) continue
      const j = this.joints[f.joint]
      const sum = pulls.get(f.joint) ?? { x: 0, y: 0 }
      pulls.set(f.joint, { x: sum.x + (f.x - j.x) / f.distance, y: sum.y + (f.y - j.y) / f.distance })
    }
    const before = this.joints.length
    const grow = (joint: number, x: number, y: number) => {
      const length = Math.hypot(x, y)
      const from = this.joints[joint]
      if (length > 1e-6) this.add(from.x + x / length, from.y + y / length, joint)
    }
    for (const [joint, { x, y }] of pulls) grow(joint, x, y)
    // Nothing in reach, or evenly matched pulls: head straight for the closest food.
    if (this.joints.length === before) {
      const f = this.food.reduce((a, b) => (b.distance < a.distance ? b : a))
      grow(f.joint, f.x - this.joints[f.joint].x, f.y - this.joints[f.joint].y)
    }
    this.stuck = this.joints.length === before
    this.notice(before)
  }

  addFood(x: number, y: number) {
    this.food.push({ x, y, joint: 0, distance: Infinity })
    this.stuck = false
    this.notice(0)
  }

  /** How many tips each joint feeds, used to thicken branches near the start. */
  tips() {
    const tips = new Float32Array(this.joints.length)
    for (let i = this.joints.length - 1; i >= 0; i--) {
      if (tips[i] === 0) tips[i] = 1
      if (this.joints[i].parent >= 0) tips[this.joints[i].parent] += tips[i]
    }
    return tips
  }
}
