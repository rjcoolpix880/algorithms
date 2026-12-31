import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerlinNoise } from './perlinNoise.ts'

test('perlin: neighbors stay close in value, and it uses most of the range', () => {
  for (const [spacing, layers] of [[12, 1], [25, 5], [4, 3]]) {
    const field = new PerlinNoise({ size: 100, spacing, layers, roughness: 50, seed: 1 }).field()
    let step = 0
    for (let i = 0; i < 9999; i++) if (i % 100 < 99) step = Math.max(step, Math.abs(field[i] - field[i + 1]))
    const [low, high] = [Math.min(...field), Math.max(...field)]
    console.log(spacing, layers, 'range', low.toFixed(2), high.toFixed(2), 'largest step', step.toFixed(2))
    assert.ok(high - low > 0.4 && low >= 0 && high <= 1)
    if (spacing > 10) assert.ok(step < 0.2)
  }
})
