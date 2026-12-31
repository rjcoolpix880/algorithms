import { useCallback, useMemo, useRef, useState } from 'react'
import { makeMap, mapDefaults, PathSearch, solve, type GridMap, type Layout, type MapConfig, type Method } from '../lib/pathfinding.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Toggle } from '../ui/controls.tsx'
import { fillSquare, PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'pathfinding',
  name: 'Pathfinding',
  summary: 'Find a short way around obstacles. Draw your own walls, or drag either end.',
  steps: [
    { title: 'Start at one end', text: 'The search begins on one square. The squares next to it go on a waiting list.' },
    { title: 'Pick the best square waiting', text: 'Each method ranks the list differently: by distance walked so far, by distance left to the goal, or by both added together.' },
    { title: 'Look at its neighbors', text: 'Open neighbors join the list. Each one remembers which square it was reached from.' },
    { title: 'Trace the route back', text: 'Once the goal is reached, follow those memories back to the start. That trail is the route.' },
  ],
  tryThis: [
    { title: 'Compare the three methods', text: 'A* and Dijkstra always find an equally short route, but A* usually searches far fewer squares to get there.' },
    { title: 'Fool the greedy one', text: 'Pick the Trap preset and switch to Greedy. It heads straight for the goal, hits the wall, and ends up with a longer route.' },
    { title: 'Draw on it', text: 'Drag on open squares to add walls, or start on a wall to erase. The search starts over with every change.' },
  ],
  wikipedia: { title: 'A* search algorithm', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/A*_search_algorithm' },
  links: [
    { title: 'Introduction to the A* algorithm', source: 'Red Blob Games', url: 'https://www.redblobgames.com/pathfinding/a-star/introduction.html' },
    { title: 'PathFinding.js, compare more methods', source: 'Xueqiao Xu', url: 'https://qiao.github.io/PathFinding.js/visual/' },
  ],
}

const presets: Preset<MapConfig>[] = [
  { value: 'rooms', label: 'Rooms', settings: { layout: 'rooms', room: 6, door: 2 } },
  { value: 'halls', label: 'Big rooms, small doors', settings: { layout: 'rooms', room: 11, door: 1 } },
  { value: 'scatter', label: 'Scattered walls', settings: { layout: 'scatter', walls: 28 } },
  { value: 'maze', label: 'Maze', settings: { layout: 'maze', openings: 6 } },
  { value: 'strict', label: 'Maze with one way through', settings: { layout: 'maze', openings: 0 } },
  { value: 'trap', label: 'Trap', settings: { layout: 'trap', span: 60 } },
]
const layouts: { value: Layout; label: string }[] = [
  { value: 'rooms', label: 'Rooms' }, { value: 'scatter', label: 'Scattered' }, { value: 'maze', label: 'Maze' }, { value: 'trap', label: 'Trap' },
]
const methods: { value: Method; label: string; hint: string }[] = [
  { value: 'astar', label: 'A*', hint: 'Adds distance walked and distance left. Shortest route, less searching.' },
  { value: 'dijkstra', label: 'Dijkstra', hint: 'Only counts distance walked. Shortest route, searches in every direction.' },
  { value: 'greedy', label: 'Greedy', hint: 'Only counts distance left. Quick, but the route may be longer.' },
]
const speedFrom = (slider: number) => Math.round(5 * 10 ** (slider / 33))

export function PathfindingPage() {
  const { settings, change, presetField } = usePreset<MapConfig>({ size: 50, layout: 'rooms' as Layout, ...mapDefaults, seed: 1 }, presets)
  const [method, setMethod] = useState<Method>('astar')
  const [diagonal, setDiagonal] = useState(false)
  const [speed, setSpeed] = useState(50)

  // Hand-drawn changes sit on top of a generated map until a new one is made.
  const generated = useMemo(() => makeMap(settings), [settings])
  const [edited, setEdited] = useState({ from: generated, map: generated })
  const map = edited.from === generated ? edited.map : generated

  const playback = useSimulation(() => new PathSearch(map, method, diagonal), [map, method, diagonal], speedFrom(speed))
  const { sim, frame } = playback
  const results = useMemo(() => methods.map((m) => ({ ...m, result: solve(map, m.value, diagonal) })), [map, diagonal])

  const paint = useCallback(
    (painter: Painter) => {
      const { walls, size, start, goal } = sim.map
      const waiting = painter.tint(0.7)
      const searched = painter.tint(0.28)
      painter.pixels((i) => (walls[i] ? 0x000000 : [0xffffff, waiting, searched][sim.state[i]]))
      const { ctx, cell, accent } = painter
      const middle = (i: number) => [((i % size) + 0.5) * cell, (Math.floor(i / size) + 0.5) * cell] as const
      ctx.fillStyle = accent
      for (const i of sim.route.slice(0, sim.shown)) fillSquare(ctx, cell, i % size, Math.floor(i / size))
      // Both ends sit in a black frame, larger than a square so they are easy to grab.
      for (const [i, color] of [[start, '#fff'], [goal, accent]] as const) {
        const [x, y] = middle(i)
        const half = Math.max(cell, 7)
        ctx.fillStyle = '#171717'
        ctx.fillRect(x - half, y - half, half * 2, half * 2)
        ctx.fillStyle = color
        ctx.fillRect(x - half * 0.55, y - half * 0.55, half * 1.1, half * 1.1)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )

  const tool = useRef<'start' | 'goal' | 'wall' | 'erase'>('wall')
  const draw = (x: number, y: number, first: boolean) => {
    const i = y * settings.size + x
    // Built from the latest state, since one fast drag can report many squares at once.
    setEdited((previous) => {
      const now: GridMap = previous.from === generated ? previous.map : generated
      if (first) {
        const near = (end: number) => Math.max(Math.abs((end % now.size) - x), Math.abs(Math.floor(end / now.size) - y)) <= 1
        tool.current = near(now.start) ? 'start' : near(now.goal) ? 'goal' : now.walls[i] ? 'erase' : 'wall'
      }
      const next = { ...now, walls: now.walls.slice() }
      if (tool.current === 'start' || tool.current === 'goal') {
        if (now.walls[i] || i === now.start || i === now.goal) return previous
        next[tool.current] = i
      } else {
        const wall = tool.current === 'wall' ? 1 : 0
        if (i === now.start || i === now.goal || now.walls[i] === wall) return previous
        next.walls[i] = wall
      }
      return { from: generated, map: next }
    })
  }
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={map.size} paint={paint} onDraw={draw} label="Grid with walls in black, searched squares tinted and the route in salmon" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New map" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <Segmented label="Method" value={method} options={methods} onChange={setMethod} />
            <p className="hint">{methods.find((m) => m.value === method)!.hint}</p>
            <table className="compare">
              <thead><tr><td /><th scope="col">Searched</th><th scope="col">Route</th></tr></thead>
              <tbody>
                {results.map(({ value, label, result }) => (
                  <tr key={value}>
                    <th scope="row" className={value === method ? 'current' : undefined}>{label}</th>
                    <td>{result.searched.toLocaleString('en-US')}</td>
                    <td>{result.found ? Math.round(result.length) : 'None'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {sim.failed && <p className="hint" role="status">No way through. Erase a wall to open one up.</p>}
          </div>
          <div className="group">
            <div className="pair">
              <Slider label="Speed" min={0} max={100} value={speed} onChange={setSpeed} format={(v) => `${speedFrom(v).toLocaleString('en-US')}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Segmented label="Map" value={settings.layout} onChange={(layout) => change({ layout })} options={layouts} />
            {settings.layout === 'rooms' && (
              <div className="pair">
                <Slider label="Smallest room" min={3} max={15} value={settings.room} onChange={(room) => change({ room })} />
                <Slider label="Door width" min={1} max={8} value={settings.door} onChange={(door) => change({ door })} />
              </div>
            )}
            {settings.layout === 'maze' && <Slider label="Extra openings" min={0} max={40} value={settings.openings} onChange={(openings) => change({ openings })} format={(v) => `${v}%`} />}
            {settings.layout === 'trap' && <Slider label="Trap size" min={10} max={90} step={5} value={settings.span} onChange={(span) => change({ span })} format={(v) => `${v}%`} />}
            {settings.layout === 'scatter' && <Slider label="Walls" min={0} max={45} value={settings.walls} onChange={(walls) => change({ walls })} format={(v) => `${v}%`} />}
            <Toggle label="Allow diagonal moves" checked={diagonal} onChange={setDiagonal} />
            {settings.layout !== 'trap' && <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />}
          </div>
        </>
      }
    />
  )
}
