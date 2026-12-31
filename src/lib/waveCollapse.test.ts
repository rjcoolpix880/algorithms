import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WaveCollapse } from './waveCollapse.ts'

const run = <T extends { finished: boolean; step(): void }>(sim: T, limit = 1e6) => {
  for (let i = 0; i < limit && !sim.finished; i++) sim.step()
  return sim
}

test('wave collapse: every finished result fits together', () => {
  const mixes = {
    even: { blank: 3, end: 1, straight: 4, corner: 4, tee: 2, cross: 1 },
    loops: { blank: 2, end: 0, straight: 3, corner: 6, tee: 0, cross: 0 },
    dense: { blank: 0, end: 0, straight: 2, corner: 2, tee: 6, cross: 4 },
  }
  for (const [name, weights] of Object.entries(mixes)) {
    let failed = 0
    let retries = 0
    for (let seed = 1; seed <= 20; seed++)
      for (const across of [4, 10, 20]) {
        const sim = run(new WaveCollapse({ across, weights, sealed: true, seed }))
        retries += sim.retries
        if (sim.failed) failed++
        else assert.ok(sim.valid, `${name} ${across} ${seed}`)
      }
    console.log(name, 'failed', failed, 'of 60, retries', retries)
    assert.equal(failed, 0)
  }
  assert.ok(run(new WaveCollapse({ across: 5, weights: { ...mixes.even, blank: 0, end: 0, straight: 0, corner: 0, tee: 0 }, sealed: true, seed: 1 })).failed)
})
