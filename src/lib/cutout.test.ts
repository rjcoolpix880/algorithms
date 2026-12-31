import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Cutout, holdsTogether, loads, type CutoutConfig } from './cutout.ts'

const base: CutoutConfig = { size: 50, holes: 'worms', cut: 1, bar: 2, longest: 60, amount: 60, limit: 4, held: 'edges', seed: 1 }

test('sheet check: spots loose pieces and thin links', () => {
  const size = 12
  const sheet = new Uint8Array(size * size)
  assert.ok(holdsTogether(sheet, size, 3))
  // A ring of cuts leaves the middle loose.
  for (let i = 3; i <= 8; i++) for (const at of [3 * size + i, 8 * size + i, i * size + 3, i * size + 8]) sheet[at] = 1
  assert.ok(!holdsTogether(sheet, size, 1))
  // One square of link is enough for a bar of 1, but not of 2.
  sheet[3 * size + 5] = 0
  assert.ok(holdsTogether(sheet, size, 1))
  assert.ok(!holdsTogether(sheet, size, 2))
  sheet[3 * size + 6] = 0
  assert.ok(holdsTogether(sheet, size, 2))
})

test('loads: a link carries everything that hangs from it', () => {
  const size = 12
  const sheet = new Uint8Array(size * size)
  for (let i = 3; i <= 8; i++) for (const at of [3 * size + i, 8 * size + i, i * size + 3, i * size + 8]) sheet[at] = 1
  sheet[3 * size + 5] = 0
  const { loads: load } = loads(sheet, size, 'edges', new Float64Array(size * size))
  // The loose middle is 4 x 4, plus the link itself.
  assert.ok(Math.abs(load[3 * size + 5] - 17) < 0.05, String(load[3 * size + 5]))
})

for (const holes of ['worms', 'slots', 'blobs', 'blocks'] as const)
  test(`cutout, ${holes}: stays in one piece, at every width, under the limit`, () => {
    for (const [cut, bar, limit, held] of [[1, 2, 4, 'edges'], [2, 3, 2, 'top'], [1, 1, 8, 'edges']] as const) {
      const sim = new Cutout({ ...base, holes, cut, bar, limit, held, longest: holes === 'blocks' ? 10 : 60 })
      const start = performance.now()
      for (let i = 0; i < 2e5 && !sim.finished; i++) sim.step()
      assert.ok(sim.finished)
      assert.ok(holdsTogether(sim.cut, 50, bar))
      assert.ok(sim.strain <= limit)
      assert.equal(sim.removed, sim.cut.reduce((a, b) => a + b, 0))
      assert.ok(sim.count > 5)
      console.log(holes, cut, bar, 'holes', sim.count, 'refused', sim.refused, 'cut %', Math.round(sim.removed / 25), 'strain', sim.strain.toFixed(1), Math.round(performance.now() - start) + 'ms')
    }
  })
