import { createRandom } from './random.ts'
import type { Simulation } from './simulation.ts'

export type FlockConfig = {
  size: number
  birds: number
  /** How far each bird can see, in squares. */
  sight: number
  /** Strength of each rule, 0 to 10. */
  apart: number
  align: number
  together: number
  seed: number
}
export type Bird = { x: number; y: number; vx: number; vy: number }

const SPEED = 0.5

export class Flock implements Simulation {
  readonly config: FlockConfig
  readonly finished = false
  birds: Bird[]
  /** Fading record of where birds have been. */
  readonly trail: Float32Array
  steps = 0
  private lure: { x: number; y: number; until: number } | null = null

  constructor(config: FlockConfig) {
    this.config = config
    const random = createRandom(config.seed)
    this.birds = Array.from({ length: config.birds }, () => {
      const heading = random() * Math.PI * 2
      return { x: random() * config.size, y: random() * config.size, vx: Math.cos(heading) * SPEED, vy: Math.sin(heading) * SPEED }
    })
    this.trail = new Float32Array(config.size ** 2)
  }

  /** Shortest way from a to b on a grid whose edges join up. */
  private toward(a: number, b: number) {
    const { size } = this.config
    const d = b - a
    return d > size / 2 ? d - size : d < -size / 2 ? d + size : d
  }

  /** Birds head for this spot for a little while. */
  callTo(x: number, y: number) {
    this.lure = { x, y, until: this.steps + 45 }
  }

  step() {
    const { size, sight, apart, align, together } = this.config
    if (this.lure && this.steps > this.lure.until) this.lure = null
    this.birds = this.birds.map((bird) => {
      let near = 0
      const [away, same, middle] = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]
      for (const other of this.birds) {
        if (other === bird) continue
        const dx = this.toward(bird.x, other.x)
        const dy = this.toward(bird.y, other.y)
        const d = Math.hypot(dx, dy)
        if (d > sight) continue
        near++
        same.x += other.vx
        same.y += other.vy
        middle.x += dx
        middle.y += dy
        // Only crowd-shy up close, and more strongly the closer it gets.
        if (d < sight * 0.45) {
          const push = 1 / Math.max(d, 0.3) ** 2
          away.x -= dx * push
          away.y -= dy * push
        }
      }
      let { vx, vy } = bird
      if (near) {
        vx += away.x * apart * 0.02 + (same.x / near - bird.vx) * align * 0.03 + (middle.x / near) * together * 0.0012
        vy += away.y * apart * 0.02 + (same.y / near - bird.vy) * align * 0.03 + (middle.y / near) * together * 0.0012
      }
      if (this.lure) {
        const dx = this.toward(bird.x, this.lure.x)
        const dy = this.toward(bird.y, this.lure.y)
        const d = Math.hypot(dx, dy) || 1
        vx += (dx / d) * 0.06
        vy += (dy / d) * 0.06
      }
      // Birds steer but never stop: hold everyone near one speed.
      const speed = Math.hypot(vx, vy) || 1
      const kept = Math.min(SPEED * 1.3, Math.max(SPEED * 0.8, speed)) / speed
      vx *= kept
      vy *= kept
      const wrap = (v: number) => (v >= size ? v - size : v < 0 ? Math.min(v + size, size - 0.001) : v)
      return { x: wrap(bird.x + vx), y: wrap(bird.y + vy), vx, vy }
    })
    for (let i = 0; i < this.trail.length; i++) this.trail[i] *= 0.93
    for (const b of this.birds) this.trail[Math.floor(b.y) * size + Math.floor(b.x)] = 1
    this.steps++
  }

  /** 0 when birds head every which way, 1 when they all agree. */
  get agreement() {
    const sum = this.birds.reduce(
      (s, b) => {
        const speed = Math.hypot(b.vx, b.vy) || 1
        return { x: s.x + b.vx / speed, y: s.y + b.vy / speed }
      },
      { x: 0, y: 0 },
    )
    return Math.hypot(sum.x, sum.y) / this.birds.length
  }
}
