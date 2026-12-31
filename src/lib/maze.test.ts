import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Maze, type MazeConfig } from './maze.ts'

const build = (options: Partial<MazeConfig>) => {
  const maze = new Maze({ size: 50, method: 'grow', dig: 100, straight: 0, starts: 1, area: 1, sideways: 50, loops: 0, hall: 1, wall: 1, seed: 1, ...options })
  for (let i = 0; i < 2e6 && !maze.finished; i++) maze.step()
  assert.ok(maze.finished, JSON.stringify(options))
  return maze
}
const kinds: Partial<MazeConfig>[] = [
  { dig: 100 }, { dig: 50 }, { dig: 0 }, { dig: 100, straight: 90 }, { dig: 100, starts: 12 }, { dig: 0, starts: 20 },
  { method: 'join' }, { method: 'wander' }, { method: 'divide' }, { method: 'lean' },
]
for (const kind of kinds)
  test(`maze ${JSON.stringify(kind)}: every room is reachable by exactly one route`, () => {
    for (const sideways of [0, 50, 100])
      for (const size of [20, 50])
        for (const seed of [1, 2]) {
          const maze = build({ ...kind, sideways, size, seed })
          const open = maze.open.reduce((a, b) => a + b, 0)
          // A maze with no loops has one opening fewer than it has rooms.
          assert.equal(open, maze.rooms ** 2 * 2 - 1)
          assert.equal(maze.walkFrom(maze.side + 1).reached, open)
        }
    const all = [1, 2, 3, 4, 5].map((seed) => build({ ...kind, seed }))
    const average = (of: (m: Maze) => number) => Math.round(all.reduce((sum, m) => sum + of(m), 0) / all.length)
    console.log(JSON.stringify(kind), 'dead ends %', average((m) => (m.deadEnds / m.rooms ** 2) * 100), 'route', average((m) => m.route.length), 'steps', average((m) => m.steps))
  })

test('maze: opening every dead end leaves none', () => {
  for (const kind of kinds) assert.equal(build({ ...kind, loops: 100 }).deadEnds, 0)
})

test('maze: halls and walls fit the grid at any width', () => {
  for (const hall of [1, 2, 5]) for (const wall of [1, 3]) for (const size of [20, 50, 100]) {
    const { drawn, side } = build({ hall, wall, size })
    assert.ok(drawn.length <= size && drawn.length > size - hall - wall)
    assert.equal(drawn.at(-1), side - 1)
  }
})

test('maze: undivided areas leave open space, and everything stays connected', () => {
  const maze = build({ method: 'divide', area: 5 })
  const open = maze.open.reduce((a, b) => a + b, 0)
  assert.ok(open > maze.rooms ** 2 * 2)
  assert.equal(maze.walkFrom(maze.side + 1).reached, open)
})
