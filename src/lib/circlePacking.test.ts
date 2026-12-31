import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CirclePacking } from './circlePacking.ts'

const run = <T extends { finished: boolean; step(): void }>(sim: T, limit = 1e6) => {
  for (let i = 0; i < limit && !sim.finished; i++) sim.step()
  return sim
}

test('packing: circles never overlap or leave the grid', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const sim = run(new CirclePacking({ size: 75, circles: 200, smallest: 1.5, largest: 12, gap: 1, seed }))
    assert.ok(sim.finished)
    const { circles } = sim
    circles.forEach((a, i) => {
      assert.ok(a.x - a.r >= -1e-6 && a.x + a.r <= 75 + 1e-6 && a.y - a.r >= -1e-6 && a.y + a.r <= 75 + 1e-6)
      for (const b of circles.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r + 1 - 1e-6)
    })
    if (seed < 4) console.log('circles', circles.length, 'covered', sim.cover().filter((c) => c >= 0).length / 5625)
  }
})
