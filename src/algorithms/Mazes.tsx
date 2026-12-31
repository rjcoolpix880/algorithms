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
  summary: 'Six ways to build a maze. Each one follows its own simple rule, and you can see the difference.',
  steps: [
    { title: 'Start with closed rooms', text: 'The grid is full of tiny rooms with walls all around. Divide does the opposite, and starts with no walls at all.' },
    { title: 'Open one wall at a time', text: 'Each method picks the next wall its own way. That choice is what gives a maze its character.' },
    { title: 'Never make a loop', text: 'A wall only opens if it leads somewhere that isn’t connected yet. That leaves exactly one route between any two rooms.' },
    { title: 'Stop when it’s all connected', text: 'Every room can be reached, and nothing is wasted. The salmon line joins two rooms that are as far apart as possible.' },
  ],
  tryThis: [
    { title: 'Compare the routes', text: 'Skip to the end with Dig, then with Spread. Dig makes long winding halls, and Spread makes lots of short dead ends.' },
    { title: 'Watch Wander', text: 'It strolls around at random and rubs out its own loops. It’s slow to start, but it’s fair: every possible maze is equally likely.' },
    { title: 'Open up the dead ends', text: 'Raise the loops setting to 100. With no dead ends left, there’s more than one way through.' },
  ],
  wikipedia: { title: 'Maze generation algorithm', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Maze_generation_algorithm' },
  links: [
    { title: 'Maze algorithms, with a demo of each', source: 'Jamis Buck', url: 'https://weblog.jamisbuck.org/2011/2/7/maze-generation-algorithm-recap' },
    { title: 'Visualizing algorithms', source: 'Mike Bostock', url: 'https://bost.ocks.org/mike/algorithms/#maze-generation' },
  ],
}

const presets: Preset<MazeConfig>[] = [
  { value: 'winding', label: 'Long winding halls', settings: { method: 'dig', loops: 0 } },
  { value: 'branchy', label: 'Lots of dead ends', settings: { method: 'spread', loops: 0 } },
  { value: 'fair', label: 'Perfectly fair', settings: { method: 'wander', loops: 0 } },
  { value: 'walls', label: 'Long straight walls', settings: { method: 'divide', loops: 0 } },
  { value: 'loops', label: 'No dead ends', settings: { method: 'dig', loops: 100 } },
]
const methods: { value: MazeMethod; label: string; hint: string }[] = [
  { value: 'dig', label: 'Dig', hint: 'Tunnel until stuck, then back up to the last place with a way out. Known as depth-first search.' },
  { value: 'spread', label: 'Spread', hint: 'Grow outward, adding a random room from the edge each time. Known as Prim’s algorithm.' },
  { value: 'join', label: 'Join', hint: 'Knock out random walls all over until the pieces meet. Known as Kruskal’s algorithm.' },
  { value: 'wander', label: 'Wander', hint: 'Stroll at random until the maze is found, erasing loops. Known as Wilson’s algorithm.' },
  { value: 'divide', label: 'Divide', hint: 'Split the space with a wall, leave one gap, then split each side. Known as recursive division.' },
  { value: 'lean', label: 'Lean', hint: 'Every room opens either up or left, so the whole maze leans one way. Known as binary tree.' },
]
const speedFrom = (slider: number) => Math.round(5 * 10 ** (slider / 33))

export function MazesPage() {
  const { settings, change, presetField } = usePreset<MazeConfig>({ size: 50, method: 'dig', loops: 0, seed: 1 }, presets)
  const [speed, setSpeed] = useState(40)
  const [showRoute, setShowRoute] = useState(true)
  const playback = useSimulation(() => new Maze(settings), [settings], speedFrom(speed))
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const route = new Set(showRoute ? sim.route : [])
      const [strong, soft] = [painter.tint(1), painter.tint(0.45)]
      painter.pixels((i) => {
        if (i === sim.latest || route.has(i)) return strong
        if (sim.working.has(i)) return soft
        return sim.open[i] ? 0xffffff : 0x000000
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, showRoute],
  )
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.side} paint={paint} label="Maze with black walls and white paths" />}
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
            <Slider label="Loops" min={0} max={100} value={settings.loops} onChange={(loops) => change({ loops })} format={(v) => `${v}%`} hint="How many dead ends get opened up at the end." />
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
