import assert from 'node:assert/strict'
import { test } from 'node:test'
import { goodSpot, Sight, SightMap } from './lineOfSight.ts'
import { makeMap, mapDefaults } from './pathfinding.ts'

const run = <T extends { finished: boolean; step(): void }>(sim: T, limit = 1e6) => {
  for (let i = 0; i < limit && !sim.finished; i++) sim.step()
  return sim
}

test('sight: sees a whole empty grid, and nothing behind a wall', () => {
  const empty = { size: 20, walls: new Uint8Array(400), start: 0, goal: 399 }
  const all = { rays: 720, view: 360, facing: 0, reach: 100 }
  assert.equal(run(new Sight(empty, 210, all)).count, 400)
  const walls = new Uint8Array(400)
  for (let y = 0; y < 20; y++) walls[y * 20 + 12] = 1
  const blocked = run(new Sight({ ...empty, walls }, 205, all))
  assert.ok(blocked.seen.every((s, i) => !s || i % 20 < 12))
  assert.equal(blocked.count, 240)
  // Facing right with a 90 degree view, nothing behind is seen.
  const half = run(new Sight(empty, 210, { ...all, view: 90 }))
  assert.ok(half.seen.every((s, i) => !s || i % 20 >= 10))
  const up = run(new Sight(empty, 210, { ...all, view: 90, facing: 90 }))
  assert.ok(up.seen.every((s, i) => !s || Math.floor(i / 20) <= 10))
})

test('sight map: every open square is counted', () => {
  const map = makeMap({ ...mapDefaults, size: 50, layout: 'rooms', walls: 0, seed: 1 })
  const sim = run(new SightMap(map, 100))
  assert.ok(sim.open.every((i) => sim.counts[i] > 0))
  console.log('most', sim.most, 'of', sim.open.length)
})

test('good spot: is open, and sees nearly as much as the best spot', () => {
  for (const layout of ['rooms', 'scatter', 'trap'] as const) {
    const map = makeMap({ ...mapDefaults, size: 50, layout, walls: 6, seed: 2 })
    const spot = goodSpot(map)
    assert.ok(!map.walls[spot])
    const { counts, most } = run(new SightMap(map, 100))
    assert.ok(counts[spot] > most * 0.75, `${layout}: sees ${counts[spot]}, best is ${most}`)
  }
})
