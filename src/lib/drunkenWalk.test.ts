import assert from 'node:assert/strict'
import { test } from 'node:test'
import { directions, DrunkenWalk, MAX_STEPS, setChance, type WalkConfig } from './drunkenWalk.ts'

const base: WalkConfig = {
  size: 100, chances: { up: 25, down: 25, left: 25, right: 25 },
  turnChance: 100, walkers: 1, start: 'center', edge: 'stop', target: 40, seed: 1,
}
const finish = (c: Partial<WalkConfig>) => {
  const walk = new DrunkenWalk({ ...base, ...c })
  while (!walk.finished) walk.step()
  return walk
}

for (const edge of ['stop', 'bounce', 'wrap'] as const)
  test(`reaches the target with edge "${edge}"`, () => {
    const walk = finish({ edge, walkers: 5, turnChance: 20 })
    assert.ok(walk.reachedTarget)
    assert.equal(walk.visits.filter((v) => v > 0).length, walk.open)
  })

test('steps needed by turn chance (average of 20 seeds)', () => {
  const average = (turnChance: number) => {
    let total = 0
    for (let seed = 1; seed <= 20; seed++) total += finish({ turnChance, seed }).steps
    return total / 20
  }
  const steps = Object.fromEntries([100, 50, 25, 10, 5, 2].map((t) => [t, Math.round(average(t))]))
  console.log(steps, 'repeat share at 100:', 1 - 4000 / steps[100])
  assert.ok(steps[25] < steps[100])
})

test('gives up rather than looping forever', () => {
  const walk = finish({ chances: { up: 100, down: 0, left: 0, right: 0 } })
  assert.equal(walk.steps, MAX_STEPS)
  assert.equal(walk.open, 51)
})

test('directions follow their chances', () => {
  const walk = new DrunkenWalk({ ...base, edge: 'wrap', target: 101, chances: { up: 10, down: 20, left: 0, right: 70 } })
  let right = 0
  for (let i = 0; i < 20000; i++) {
    walk.step()
    if (walk.walkers[0].dx === 1) right++
    assert.notEqual(walk.walkers[0].dx, -1)
  }
  assert.ok(Math.abs(right / 20000 - 0.7) < 0.02)
})

test('any mix can be set one direction at a time, in any order', () => {
  const mixes = [[25, 25, 25, 25], [0, 80, 10, 10], [100, 0, 0, 0], [7, 13, 33, 47]]
  const orders = directions.flatMap((a) => directions.flatMap((b) => directions.flatMap((c) => directions.map((d) => [a, b, c, d])))).filter((o) => new Set(o).size === 4)
  for (const from of mixes) for (const to of mixes) for (const order of orders) {
    let chances = Object.fromEntries(directions.map((d, i) => [d, from[i]])) as WalkConfig['chances']
    let held: typeof directions = []
    for (const d of order) {
      chances = setChance(chances, d, to[directions.indexOf(d)], held)
      held = [d, ...held].slice(0, 2)
    }
    assert.deepEqual(directions.map((d) => chances[d]), to)
  }
})

test('chances always total 100', () => {
  let chances = base.chances
  for (const [d, v] of [['up', 100], ['up', 40], ['left', 33], ['right', 0], ['down', 7]] as const) {
    chances = setChance(chances, d, v)
    assert.equal(directions.reduce((s, k) => s + chances[k], 0), 100)
    assert.equal(chances[d], v)
    assert.ok(directions.every((k) => chances[k] >= 0))
  }
})
