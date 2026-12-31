import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Flock } from './flocking.ts'

test('flocking: birds end up agreeing only when they align', () => {
  const average = (align: number) => {
    let sum = 0
    for (let seed = 1; seed <= 5; seed++) {
      const sim = new Flock({ size: 50, birds: 40, sight: 8, apart: 5, align, together: 4, seed })
      for (let i = 0; i < 600; i++) sim.step()
      assert.ok(sim.birds.every((b) => b.x >= 0 && b.y >= 0 && b.x < 50 && b.y < 50))
      sum += sim.agreement / 5
    }
    return sum
  }
  const [on, off] = [average(5), average(0)]
  console.log('agreement with', on.toFixed(2), 'without', off.toFixed(2))
  assert.ok(on > off + 0.3)
})
