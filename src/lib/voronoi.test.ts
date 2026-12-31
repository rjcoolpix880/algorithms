import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Voronoi } from './voronoi.ts'

const run = <T extends { finished: boolean; step(): void }>(sim: T, limit = 1e6) => {
  for (let i = 0; i < limit && !sim.finished; i++) sim.step()
  return sim
}

test('voronoi: relaxing evens out the regions', () => {
  for (const metric of ['straight', 'blocks', 'square'] as const) {
    const config = { size: 50, points: 16, metric, seed: 1 }
    const plain = run(new Voronoi({ ...config, rounds: 0 })).regionSizes()
    const relaxed = run(new Voronoi({ ...config, rounds: 30 }), 500)
    const even = relaxed.regionSizes()
    console.log(metric, plain, even)
    assert.ok(relaxed.finished)
    assert.ok(even.largest / even.smallest < plain.largest / plain.smallest)
  }
})
