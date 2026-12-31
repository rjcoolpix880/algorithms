import { useCallback, useState } from 'react'
import { Maze, type MazeConfig, type MazeMethod } from '../lib/maze.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'mazes',
  name: 'Mazes',
  summary: 'Carve halls until every room connects. A few small choices shape the whole maze.',
  steps: [
    { title: 'Start with closed rooms', text: 'The grid is full of tiny rooms with walls all around. Divide does the opposite, and starts with no walls at all.' },
    { title: 'Open one wall at a time', text: 'Each step digs from the newest room, or from any earlier one. That choice is what gives a maze its character.' },
    { title: 'Never make a loop', text: 'A wall only opens if it leads somewhere that isn’t connected yet. That leaves exactly one route between any two rooms.' },
    { title: 'Stop when it’s all connected', text: 'Every room can be reached, and nothing is wasted. The salmon line joins two rooms that are as far apart as possible.' },
  ],
  tryThis: [
    { title: 'Dig less', text: 'Slide “Keep digging” from 100% down to 0% and skip to the end each time. Halls get shorter, dead ends multiply, and the way through shrinks.' },
    { title: 'Try another method', text: 'Wander strolls around at random and rubs out its own loops. It’s slow to start, but it’s fair: every possible maze is equally likely.' },
    { title: 'Open up the dead ends', text: 'Raise the loops setting to 100. With no dead ends left, there’s more than one way through.' },
    { title: 'Start from many places', text: 'Turn start points up to 20 and watch the patches grow until they meet. One opening then joins each patch to the rest.' },
  ],
  wikipedia: { title: 'Maze generation algorithm', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Maze_generation_algorithm' },
  links: [
    { title: 'Maze algorithms, with a demo of each', source: 'Jamis Buck', url: 'https://weblog.jamisbuck.org/2011/2/7/maze-generation-algorithm-recap' },
    { title: 'Visualizing algorithms', source: 'Mike Bostock', url: 'https://bost.ocks.org/mike/algorithms/#maze-generation' },
  ],
}

const plain = { method: 'grow', dig: 100, straight: 0, sideways: 50, starts: 1, loops: 0, hall: 1, wall: 1 } as const
const presets: Preset<MazeConfig>[] = [
  { value: 'winding', label: 'Long winding halls', settings: plain },
  { value: 'branchy', label: 'Lots of dead ends', settings: { ...plain, dig: 0 } },
  { value: 'straight', label: 'Long straight halls', settings: { ...plain, straight: 90 } },
  { value: 'stripes', label: 'Side to side', settings: { ...plain, dig: 50, sideways: 95 } },
  { value: 'patches', label: 'Many starting points', settings: { ...plain, straight: 60, starts: 20 } },
  { value: 'thick', label: 'Thick walls', settings: { ...plain, dig: 30, hall: 1, wall: 3 } },
  { value: 'loops', label: 'No dead ends', settings: { ...plain, loops: 100 } },
  { value: 'fair', label: 'Perfectly fair', settings: { ...plain, method: 'wander' } },
  { value: 'rooms', label: 'Rooms and walls', settings: { ...plain, method: 'divide', area: 4 } },
]
const methods: { value: MazeMethod; label: string; hint: string }[] = [
  { value: 'grow', label: 'Grow', hint: 'At 100% digging, it’s depth-first search. At 0%, it’s close to Prim’s algorithm.' },
  { value: 'join', label: 'Join', hint: 'Knock out random walls all over until the pieces meet. Known as Kruskal’s algorithm.' },
  { value: 'wander', label: 'Wander', hint: 'Stroll at random until the maze is found, erasing loops. Known as Wilson’s algorithm.' },
  { value: 'divide', label: 'Divide', hint: 'Split the space with a wall, leave one gap, then split each side. Known as recursive division.' },
  { value: 'lean', label: 'Lean', hint: 'Every room opens either up or left, so the whole maze leans one way. Known as binary tree.' },
]
const percent = (v: number) => `${v}%`
const speedFrom = (slider: number) => Math.round(5 * 10 ** (slider / 33))

export function MazesPage() {
  const { settings, change, presetField } = usePreset<MazeConfig>({ size: 50, ...plain, area: 1, seed: 1 }, presets)
  const [speed, setSpeed] = useState(40)
  const [showRoute, setShowRoute] = useState(true)
  const playback = useSimulation(() => new Maze(settings), [settings], speedFrom(speed))
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const route = new Set(showRoute ? sim.route : [])
      const [strong, soft] = [painter.tint(1), painter.tint(0.45)]
      const { side, drawn } = sim
      painter.pixels((at) => {
        // Halls and walls can be several squares wide.
        const i = drawn[Math.floor(at / drawn.length)] * side + drawn[at % drawn.length]
        if (i === sim.latest || route.has(i)) return strong
        if (sim.working.has(i)) return soft
        return sim.open[i] ? 0xffffff : 0x000000
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, showRoute],
  )
  const growing = settings.method === 'grow'
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.drawn.length} paint={paint} label="Maze with black walls and white paths" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New maze" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Steps">{sim.steps.toLocaleString('en-US')}</Stat>
              <Stat label="Dead ends">{sim.finished ? `${Math.round((sim.deadEnds / sim.rooms ** 2) * 100)}%` : '–'}</Stat>
              <Stat label="Way through">{sim.finished ? sim.route.length : '–'}</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={0} max={100} value={speed} onChange={setSpeed} format={(v) => `${speedFrom(v).toLocaleString('en-US')}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Select label="Method" value={settings.method} onChange={(method) => change({ method })} options={methods} />
            <p className="hint">{methods.find((m) => m.value === settings.method)!.hint}</p>
            <div className="pair">
              <Slider label="Keep digging" min={0} max={100} value={settings.dig} onChange={(dig) => change({ dig })} format={percent} off={!growing} />
              <Slider label="Go straight" min={0} max={100} value={settings.straight} onChange={(straight) => change({ straight })} format={percent} off={!growing} />
              <Slider label="Start points" min={1} max={40} value={settings.starts} onChange={(starts) => change({ starts })} off={!growing} />
              <Slider label="Room size" min={1} max={12} value={settings.area} onChange={(area) => change({ area })} off={settings.method !== 'divide'} />
              <Slider label="Sideways" min={0} max={100} value={settings.sideways} onChange={(sideways) => change({ sideways })} format={percent} />
              <Slider label="Loops" min={0} max={100} value={settings.loops} onChange={(loops) => change({ loops })} format={percent} />
              <Slider label="Hall width" min={1} max={6} value={settings.hall} onChange={(hall) => change({ hall })} />
              <Slider label="Wall width" min={1} max={6} value={settings.wall} onChange={(wall) => change({ wall })} />
            </div>
            <p className="hint">Sideways favors halls running left and right.</p>
          </div>
          <div className="group">
            <Toggle label="Show the way through" checked={showRoute} onChange={setShowRoute} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
