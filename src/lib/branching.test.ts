import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Branching } from './branching.ts'

const run = <T extends { finished: boolean; step(): void }>(sim: T, limit = 1e6) => {
  for (let i = 0; i < limit && !sim.finished; i++) sim.step()
  return sim
}

test('branching: finishes, stays connected and eats most food', () => {
  for (const from of ['bottom', 'center', 'edges', 'scattered'] as const)
    for (const starts of [1, 4, 40])
    for (const reach of [5, 20])
      for (let seed = 1; seed <= 4; seed++) {
        const sim = run(new Branching({ size: 100, food: 200, reach, eat: 3, starts, from, shape: 'square', seed }), 3000)
        assert.ok(sim.finished)
        assert.equal(sim.joints.filter((j) => j.parent === -1).length, starts)
        assert.ok(sim.joints.every((j, i) => j.parent < i))
        assert.ok(sim.joints.every((j) => j.x >= -1 && j.y >= -1 && j.x <= 101 && j.y <= 101))
        assert.ok(sim.food.length < 60, 'left ' + sim.food.length)
        if (seed === 1) console.log(from, starts, reach, 'joints', sim.joints.length, 'food left', sim.food.length)
      }
})
