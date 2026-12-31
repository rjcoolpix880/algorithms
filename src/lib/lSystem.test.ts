import assert from 'node:assert/strict'
import { test } from 'node:test'
import { expand, LSystem } from './lSystem.ts'

test('l-system: rewrites like the textbook example', () => {
  const rules = [{ symbol: 'A', becomes: 'AB' }, { symbol: 'B', becomes: 'A' }]
  assert.deepEqual(expand({ start: 'A', rules, rounds: 5 }), { text: 'ABAABABAABAAB', rounds: 5 })
})

test('l-system: Hilbert curve never crosses itself, and long text stops growing', () => {
  const config = {
    size: 100, start: 'A', angle: 90, wobble: 0, seed: 1, rounds: 5,
    rules: [{ symbol: 'A', becomes: '+BF-AFA-FB+' }, { symbol: 'B', becomes: '-AF+BFB+FA-' }],
  }
  const sim = new LSystem(config)
  assert.equal(sim.lines.length, 4 ** 5 - 1)
  assert.equal(new Set(sim.lines.map((l) => l.x1 + ',' + l.y1)).size, 4 ** 5 - 1)
  while (!sim.finished) sim.step()
  const long = new LSystem({ ...config, rounds: 12 })
  assert.ok(long.rounds < 12 && long.text.length <= 60000)
  assert.equal(new LSystem({ ...config, start: ']]+' }).lines.length, 0)
})
