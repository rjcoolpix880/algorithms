import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Maze, type MazeMethod } from './maze.ts'

const build = (method: MazeMethod, loops = 0, size = 50, seed = 1) => {
  const maze = new Maze({ size, method, loops, seed })
  for (let i = 0; i < 1e6 && !maze.finished; i++) maze.step()
  assert.ok(maze.finished, method)
  return maze
}

for (const method of ['dig', 'spread', 'join', 'wander', 'divide', 'lean'] as const)
  test(`maze, ${method}: every room is reachable by exactly one route`, () => {
    for (const size of [20, 50])
      for (const seed of [1, 2, 3]) {
        const maze = build(method, 0, size, seed)
        const open = maze.open.reduce((a, b) => a + b, 0)
        // A maze with no loops has one opening fewer than it has rooms.
        assert.equal(open, maze.rooms ** 2 * 2 - 1)
        assert.equal(maze.walkFrom(maze.side + 1).reached, open)
        assert.ok(maze.route.length > maze.side)
      }
    const maze = build(method)
    console.log(method, 'steps', maze.steps, 'dead ends %', Math.round((maze.deadEnds / maze.rooms ** 2) * 100), 'route', maze.route.length)
  })

test('maze: opening every dead end leaves none', () => {
  const maze = build('spread', 100)
  assert.equal(maze.deadEnds, 0)
})
