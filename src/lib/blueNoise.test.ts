import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dotsAfter, measureSpacing, runBlueNoise } from './blueNoise.ts'

const sum = (a: Uint8Array) => a.reduce((x, y) => x + y, 0)
const base = { size: 100, density: 10, reach: 1.5, seed: 1 }

for (const density of [2, 10, 30, 40])
  test(`spreads dots out at ${density}% without adding or losing any`, () => {
    const t = performance.now()
    const run = runBlueNoise({ ...base, density })
    const ms = performance.now() - t
    const before = measureSpacing(run.start, 100)
    const after = measureSpacing(run.end, 100)
    console.log(density, 'moves', run.moves.length / 2, 'ms', ms.toFixed(0), before, after)
    assert.equal(sum(run.start), density * 100)
    assert.equal(sum(run.end), density * 100)
    assert.ok(run.moves.length / 2 < 10000, 'settled before the safety limit')
    assert.ok(after.biggestGap < before.biggestGap)
    assert.ok(after.touching <= before.touching)
    assert.deepEqual(dotsAfter(run, run.moves.length / 2), run.end)
  })

for (const size of [20, 25, 50])
  test(`spreads dots out on a ${size} grid`, () => {
    const run = runBlueNoise({ ...base, size })
    assert.ok(measureSpacing(run.end, size).touching < measureSpacing(run.start, size).touching)
    assert.equal(sum(run.end), sum(run.start))
  })

for (const reach of [0.5, 3, 6])
  test(`settles with reach ${reach}`, () => {
    const run = runBlueNoise({ ...base, reach })
    console.log('reach', reach, run.moves.length / 2, measureSpacing(run.end, 100))
    assert.ok(run.moves.length / 2 < 10000)
  })

test('same seed gives the same result', () => {
  assert.deepEqual(runBlueNoise(base), runBlueNoise(base))
  assert.notDeepEqual(runBlueNoise(base).start, runBlueNoise({ ...base, seed: 2 }).start)
})
