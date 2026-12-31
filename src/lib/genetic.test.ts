import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Genetic, type GeneticConfig } from './genetic.ts'

const run = <T extends { finished: boolean; step(): void }>(sim: T, limit = 1e6) => {
  for (let i = 0; i < limit && !sim.finished; i++) sim.step()
  return sim
}

test('genetic: mutation is what gets it to the top', () => {
  const base: GeneticConfig = { size: 50, population: 30, rivals: 3, mutation: 30, jump: 4, hills: 6, start: 'spread', seed: 1 }
  const found = (changes: Partial<GeneticConfig>) => {
    let n = 0
    let generations = 0
    for (let seed = 1; seed <= 40; seed++) {
      const sim = run(new Genetic({ ...base, ...changes, seed }))
      if (sim.foundTop) (n++, (generations += sim.generation))
    }
    return `${n}/40 in ${Math.round(generations / Math.max(1, n))}`
  }
  const results = { base: found({}), none: found({ mutation: 0 }), wild: found({ mutation: 100, jump: 20 }), tiny: found({ population: 4 }), corner: found({ start: 'corner' }), picky: found({ rivals: 10, jump: 2 }) }
  console.log(results)
  assert.ok(parseInt(results.base) > parseInt(results.none))
})
