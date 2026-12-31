import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeMap, mapDefaults, solve, type Layout } from './pathfinding.ts'

test('pathfinding: A* is as short as Dijkstra and searches no more', () => {
  let routes = 0
  for (const layout of ['rooms', 'scatter', 'maze', 'trap'] as Layout[])
    for (const size of [20, 50, 75])
      for (let seed = 1; seed <= 8; seed++)
        for (const diagonal of [false, true]) {
          const map = makeMap({ ...mapDefaults, size, layout, walls: 25, seed })
          const [d, a, g] = (['dijkstra', 'astar', 'greedy'] as const).map((m) => solve(map, m, diagonal))
          assert.equal(a.found, d.found)
          assert.equal(g.found, d.found)
          if (layout !== 'scatter') assert.ok(d.found, `${layout} ${size} ${seed} is connected`)
          if (!d.found) continue
          routes++
          assert.ok(Math.abs(a.length - d.length) < 1e-6)
          assert.ok(g.length >= d.length - 1e-6)
          assert.ok(a.searched <= d.searched)
          assert.equal(a.route[0], map.start)
          assert.equal(a.route.at(-1), map.goal)
          assert.ok(a.route.every((i) => !map.walls[i]))
          if (size === 50 && seed === 1 && !diagonal)
            console.log(layout, [d, a, g].map((s) => `${s.searched}/${s.length}`).join('  '))
        }
  assert.ok(routes > 150)
})

test('maps: every room, door and opening setting leaves a way through', () => {
  for (const size of [20, 50, 100])
    for (let seed = 1; seed <= 4; seed++) {
      for (const room of [3, 8, 15]) for (const door of [1, 4, 8]) assert.ok(solve(makeMap({ ...mapDefaults, size, layout: 'rooms', room, door, seed }), 'astar', false).found)
      for (const openings of [0, 40]) assert.ok(solve(makeMap({ ...mapDefaults, size, layout: 'maze', openings, seed }), 'astar', false).found)
      for (const span of [10, 90]) assert.ok(solve(makeMap({ ...mapDefaults, size, layout: 'trap', span, seed }), 'astar', false).found)
    }
})
