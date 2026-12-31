import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Annealing } from './annealing.ts'

const run = <T extends { finished: boolean; step(): void }>(sim: T, limit = 1e6) => {
  for (let i = 0; i < limit && !sim.finished; i++) sim.step()
  return sim
}

test('annealing: heat helps it find shorter routes', () => {
  const average = (heat: number, tries: number) => {
    let sum = 0
    for (let seed = 1; seed <= 20; seed++) {
      const sim = run(new Annealing({ size: 75, stops: 40, heat, tries, seed }))
      const measured = sim.route.reduce((s, a, i) => s + Math.hypot(a.x - sim.route[(i + 1) % 40].x, a.y - sim.route[(i + 1) % 40].y), 0)
      assert.ok(Math.abs(measured - sim.length) < 1e-6)
      sum += sim.length / sim.startLength / 20
    }
    return sum
  }
  const result = { none: average(0, 20000), some: average(30, 20000), rushed: average(30, 1500), hot: average(100, 20000) }
  console.log(result)
  assert.ok(result.some < result.none && result.some < result.rushed)
})
