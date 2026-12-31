import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SlimeMold } from './slimeMold.ts'

test('slime mold: gathers into paths without blowing up', () => {
  const sim = new SlimeMold({ size: 100, walkers: 1000, ahead: 5, spread: 30, turn: 45, fade: 10, food: 8, seed: 1 })
  for (let i = 0; i < 600; i++) sim.step()
  assert.ok(sim.trail.every((v) => v >= 0 && v <= 5))
  const sorted = [...sim.trail].sort((a, b) => b - a)
  const top = sorted.slice(0, 2000).reduce((a, b) => a + b, 0) / sorted.reduce((a, b) => a + b, 0)
  console.log('share of trail in the busiest fifth', top.toFixed(2), 'p50', sorted[5000].toFixed(2), 'p90', sorted[1000].toFixed(2))
  assert.ok(top > 0.4)
})

test('slime mold: trails reach the food', () => {
  for (const seed of [1, 2, 3]) {
    const size = 100
    const sim = new SlimeMold({ size, walkers: 1000, ahead: 7, spread: 30, turn: 45, fade: 10, food: 8, seed })
    for (let i = 0; i < 500; i++) sim.step()
    // Look for a trail crossing a ring well outside the scent the food gives off itself.
    const linked = [...sim.food].filter((i) =>
      Array.from({ length: 60 }, (_, n) => (n / 30) * Math.PI).some((angle) => {
        const x = Math.round((i % size) + Math.cos(angle) * 8 + size) % size
        const y = Math.round(Math.floor(i / size) + Math.sin(angle) * 8 + size) % size
        return sim.trail[y * size + x] > 0.15
      }),
    )
    assert.ok(linked.length >= 7, `seed ${seed}: ${linked.length} of 8 linked`)
  }
})
