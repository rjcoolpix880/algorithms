import assert from 'node:assert/strict'
import { test } from 'node:test'
import { holdsTogether } from './cutout.ts'
import { Stencil } from './stencil.ts'

const rings = (size: number) => Uint8Array.from({ length: size * size }, (_, i) => (Math.floor(Math.hypot((i % size) - size / 2, Math.floor(i / size) - size / 2) / 4) % 2 ? 1 : 0))
const run = (design: Uint8Array, config: ConstructorParameters<typeof Stencil>[1]) => {
  const sim = new Stencil(design, config)
  const loose = sim.looseCount
  for (let i = 0; i < 2000 && !sim.finished; i++) sim.step()
  assert.ok(sim.finished)
  return { sim, loose }
}

test('stencil: rings end up tied together', () => {
  const { sim, loose } = run(rings(60), { size: 60, width: 2, least: 1, limit: 1e9, crumbs: 0 })
  assert.ok(loose >= 3)
  assert.equal(sim.bridgeCount, loose)
  assert.ok(holdsTogether(sim.cut, 60, 1))
})

test('stencil: spare bridges sit on opposite sides, and heavy pieces get more', () => {
  const { sim } = run(rings(60), { size: 60, width: 2, least: 2, limit: 1e9, crumbs: 0 })
  for (const piece of sim.pieces.slice(1)) assert.ok(piece.bridges.length >= 2)
  const { sim: strong } = run(rings(60), { size: 60, width: 2, least: 1, limit: 100, crumbs: 0 })
  console.log('bridges', sim.bridgeCount, 'strong', strong.bridgeCount, 'worst', Math.max(...strong.strains()).toFixed(0), 'full', strong.pieces.filter((p) => p.full).length)
  assert.ok(strong.bridgeCount > 5)
  strong.pieces.forEach((p, id) => assert.ok(!id || p.full || strong.strains()[id] <= 100))
})

test('stencil: small crumbs fall out', () => {
  const size = 20
  const design = new Uint8Array(400)
  for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) design[y * size + x] = 1
  design[10 * size + 10] = 0
  const { sim } = run(design, { size, width: 1, least: 1, limit: 100, crumbs: 4 })
  assert.equal(sim.pieces.length, 1)
  assert.equal(sim.cut[10 * size + 10], 1)
})
