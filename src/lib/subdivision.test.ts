import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Subdivision } from './subdivision.ts'

const run = <T extends { finished: boolean; step(): void }>(sim: T, limit = 1e6) => {
  for (let i = 0; i < limit && !sim.finished; i++) sim.step()
  return sim
}

test('subdivision: pieces never overlap or get too small', () => {
  for (const order of ['largest', 'random'] as const)
    for (const cut of ['longest', 'random'] as const)
      for (const uneven of [0, 60, 100])
        for (let seed = 1; seed <= 10; seed++) {
          const sim = run(new Subdivision({ size: 50, pieces: 30, smallest: 4, uneven, order, cut, seed }))
          assert.ok(sim.finished && sim.pieces.length > 8)
          assert.ok(sim.pieces.every((p) => p.w >= 4 && p.h >= 4))
          const covered = sim.areas().filter((a) => a > 0).length
          assert.equal(covered, sim.pieces.reduce((sum, p) => sum + p.w * p.h, 0))
        }
})
