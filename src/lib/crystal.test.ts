import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Crystal } from './crystal.ts'

const grow = (options: object) => {
  const sim = new Crystal({ size: 100, from: 'center', seeds: 20, sticky: 100, pull: 0, pieces: 5000, seed: 1, ...options })
  const start = performance.now()
  while (!sim.finished) sim.step()
  console.log(JSON.stringify(options), 'pieces', sim.count, Math.round(performance.now() - start) + 'ms')
  return sim
}

test('crystal: everything is connected to the start', () => {
  const { solid } = grow({})
  const queue = [50 * 100 + 50]
  const seen = new Set(queue)
  for (const at of queue) for (const to of [at - 1, at + 1, at - 100, at + 100]) if (solid[to] && !seen.has(to)) seen.add(to), queue.push(to)
  assert.equal(seen.size, solid.reduce((a, b) => a + b, 0))
})
test('crystal: less sticky means denser, and every start works', () => {
  assert.ok(grow({ sticky: 5 }).count > grow({}).count * 1.2)
  for (const from of ['bottom', 'edges']) assert.ok(grow({ from }).count > 300)
  grow({ pull: 20 })
})
test('crystal: scattered seeds fill the grid', () => {
  for (const seeds of [1, 20, 60]) assert.ok(grow({ from: 'scattered', seeds, pull: seeds === 60 ? 20 : 0 }).count > 500)
})
test('crystal: growing from the edges fills the grid', () => {
  assert.ok(grow({ from: 'edges' }).count > 1200)
})
