import assert from 'node:assert/strict'
import { test } from 'node:test'
import { insideShape } from './grid.ts'
import { Folding, type FoldingConfig } from './folding.ts'

const base: FoldingConfig = { size: 100, gap: 5, growth: 2, smooth: 40, start: 'loops', count: 1, shape: 'circle', seed: 1 }
for (const options of [{}, { gap: 3 }, { start: 'lines', shape: 'square' }, { count: 3, shape: 'leaf', gap: 4 }, { count: 20, shape: 'square', gap: 3 }, { start: 'lines', count: 8, gap: 4, smooth: 60 }] as Partial<FoldingConfig>[])
  test(`folding: grows long and fills the space ${JSON.stringify(options)}`, () => {
    const sim = new Folding({ ...base, ...options })
    const from = sim.length
    const start = performance.now()
    for (let i = 0; i < 3000 && !sim.finished; i++) sim.step()
    const points = sim.lines.flatMap((l) => l.points)
    assert.ok(points.every((p) => p.x >= 0 && p.y >= 0 && p.x < 100 && p.y < 100))
    assert.ok(sim.finished)
    assert.ok(sim.length > from * (sim.config.count > 3 ? 1.5 : 5))
    // Every open spot inside the shape is close to some part of the line.
    const { gap, shape } = sim.config
    let empty = 0
    for (let y = 2; y < 100; y += 4) for (let x = 2; x < 100; x += 4) if (insideShape(shape, x / 100, y / 100) && !points.some((p) => Math.hypot(p.x - x, p.y - y) < gap * 1.5)) empty++
    assert.ok(empty < 6, `${empty} spots left empty`)
    console.log(JSON.stringify(options), 'steps', sim.steps, sim.finished, 'points', points.length, 'length', Math.round(from), Math.round(sim.length), 'covered', sim.draw().reduce((a, b) => a + b, 0) / 100, Math.round(performance.now() - start) + 'ms')
  })
