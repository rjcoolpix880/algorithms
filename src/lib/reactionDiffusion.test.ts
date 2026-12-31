import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ReactionDiffusion } from './reactionDiffusion.ts'

test('reaction-diffusion: stays stable and makes a pattern', () => {
  for (const [name, feed, kill] of [['coral', 0.0545, 0.062], ['spots', 0.03, 0.062], ['maze', 0.029, 0.057], ['holes', 0.039, 0.058], ['restless', 0.018, 0.051]] as const) {
    const sim = new ReactionDiffusion({ size: 60, feed, kill, scale: 0.6, drops: 6, seed: 1 })
    for (let i = 0; i < 5000; i++) sim.step()
    const share = sim.growth.filter((v) => v > 0.18).length / sim.growth.length
    console.log(name, 'dark share', share.toFixed(2), 'peak', Math.max(...sim.growth).toFixed(2))
    assert.ok(sim.growth.every((v) => v >= 0 && v <= 1))
    assert.ok(share > 0.02 && share < 0.95, name)
  }
})
