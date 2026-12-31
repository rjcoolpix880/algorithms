import { useCallback, useRef, useState } from 'react'
import { CellularAutomata, type AutomataConfig } from '../lib/cellularAutomata.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { CountPicker, GridSizeSlider, SeedField, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'cellular-automata',
  name: 'Cellular automata',
  summary: 'Every square follows the same small rule, and large patterns appear. Draw on the grid to add squares.',
  steps: [
    { title: 'Fill some squares', text: 'Each square is either filled or empty. A random mix is a good place to start.' },
    { title: 'Count the neighbors', text: 'Every square looks at the 8 squares around it and counts how many are filled.' },
    { title: 'Apply the rule', text: 'The count decides what happens next. An empty square may fill in, and a filled one may stay or clear.' },
    { title: 'Change all at once', text: 'Every square updates at the same moment, then the whole thing repeats. No square ever sees the bigger picture.' },
  ],
  tryThis: [
    { title: 'Draw while it runs', text: 'Drag across the Game of Life to drop in new squares and watch the disturbance spread.' },
    { title: 'Smooth out noise', text: 'Pick Caves. Squares copy whatever most of their neighbors are doing, so random specks turn into solid shapes.' },
    { title: 'Change one number', text: 'Pick Maze, then turn off 5 under “Stays filled with”. The corridors grow longer and straighter from that one small change.' },
  ],
  wikipedia: { title: 'Cellular automaton', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Cellular_automaton' },
  links: [
    { title: 'Cellular automata', source: 'The Nature of Code', url: 'https://natureofcode.com/cellular-automata/' },
    { title: 'Making cave-like levels with cellular automata', source: 'RogueBasin', url: 'https://www.roguebasin.com/index.php/Cellular_Automata_Method_for_Generating_Random_Cave-Like_Levels' },
  ],
}

const presets: Preset<AutomataConfig>[] = [
  { value: 'life', label: 'Game of Life', settings: { born: [3], survives: [2, 3], density: 25 } },
  { value: 'caves', label: 'Caves', settings: { born: [5, 6, 7, 8], survives: [4, 5, 6, 7, 8], density: 48 } },
  { value: 'maze', label: 'Maze', settings: { born: [3], survives: [1, 2, 3, 4, 5], density: 5 } },
  { value: 'coral', label: 'Coral', settings: { born: [3], survives: [4, 5, 6, 7, 8], density: 25 } },
  { value: 'dayNight', label: 'Day and night', settings: { born: [3, 6, 7, 8], survives: [3, 4, 6, 7, 8], density: 50 } },
]

export function CellularAutomataPage() {
  const { settings, change, presetField } = usePreset<AutomataConfig>({ size: 50, density: 25, born: [3], survives: [2, 3], wrap: true, seed: 1 }, presets)
  const [speed, setSpeed] = useState(8)
  const playback = useSimulation(() => new CellularAutomata(settings), [settings], speed)
  const { sim, frame, redraw } = playback
  const filling = useRef(true)

  const paint = useCallback(
    (painter: Painter) => {
      const fresh = painter.tint(1)
      painter.pixels((i) => (sim.cells[i] ? (sim.fresh[i] ? fresh : 0x171717) : 0xffffff))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const draw = (x: number, y: number, first: boolean) => {
    if (first) filling.current = !sim.cells[y * sim.config.size + x]
    sim.set(x, y, filling.current)
    redraw()
  }
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} onDraw={draw} label="Grid of filled and empty squares. Newly filled squares are salmon" />}
      transport={<PlaybackBar playback={playback} skipBy={100} shuffleLabel="New start" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Step">{sim.generation}</Stat>
              <Stat label="Filled">{Math.round(sim.filledPercent)}%</Stat>
              <Stat label="Changed">{Math.max(0, sim.changed)}</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={60} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <CountPicker label="Fills in with" value={settings.born} onChange={(born) => change({ born })} />
            <CountPicker label="Stays filled with" value={settings.survives} onChange={(survives) => change({ survives })} />
            <p className="hint">How many of its 8 neighbors need to be filled.</p>
          </div>
          <div className="group">
            <Slider label="Filled at the start" min={0} max={100} value={settings.density} onChange={(density) => change({ density })} format={(v) => `${v}%`} />
            <Toggle label="Wrap around the edges" checked={settings.wrap} onChange={(wrap) => change({ wrap })} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
