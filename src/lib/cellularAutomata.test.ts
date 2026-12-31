import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CellularAutomata } from './cellularAutomata.ts'

test('automata: a glider travels and a block stays still', () => {
  const life = { size: 20, density: 0, born: [3], survives: [2, 3], wrap: true, seed: 1 }
  const glider = new CellularAutomata(life)
  const shape = [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]
  for (const [x, y] of shape) glider.set(x, y, true)
  for (let i = 0; i < 4; i++) glider.step()
  assert.equal(glider.cells.reduce((a, b) => a + b, 0), 5)
  for (const [x, y] of shape) assert.equal(glider.cells[(y + 1) * 20 + x + 1], 1)
  const block = new CellularAutomata(life)
  for (const [x, y] of [[5, 5], [6, 5], [5, 6], [6, 6]]) block.set(x, y, true)
  block.step()
  assert.ok(block.finished)
})
