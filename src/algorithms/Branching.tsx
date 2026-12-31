import { useCallback, useState } from 'react'
import { Branching, type BranchingConfig } from '../lib/branching.ts'
import { eachOnLine } from '../lib/grid.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'branching-growth',
  name: 'Branching growth',
  summary: 'Branches reach toward scattered food, splitting as they go, like a tree or the veins of a leaf. Draw to add food.',
  steps: [
    { title: 'Scatter food', text: 'Salmon squares are food. One or more roots wait at their starting points.' },
    { title: 'Each food picks a branch', text: 'Every piece of food within reach pulls on the closest bit of branch, and only that bit.' },
    { title: 'Grow toward the pull', text: 'Each pulled bit grows one step in the average direction of its food. Pulled two ways, the tree ends up forking.' },
    { title: 'Use up the food', text: 'Food disappears once a branch gets close. Growth ends when none is left. This is called space colonization.' },
  ],
  tryThis: [
    { title: 'Change the reach', text: 'A short reach makes branches wander from one piece of food to the next. A long reach makes them sweep straight and wide.' },
    { title: 'Start from many places', text: 'Raise the start points to 20 or more. Each one claims the food it reaches first, and thin gaps open up where they meet.' },
    { title: 'Fill a shape', text: 'Pick Leaf or Fill a circle. Food is packed inside the shape, so the branches grow until they cover it.' },
    { title: 'Feed it', text: 'Draw a line of food through an empty area and watch the branches chase it.' },
  ],
  wikipedia: { title: 'L-system, a different way to grow plants', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/L-system' },
  links: [
    { title: 'Modeling trees with a space colonization algorithm, the original paper', source: 'Algorithmic Botany', url: 'https://algorithmicbotany.org/papers/colonization.egwnp2007.html' },
    { title: 'Visual experiments with space colonization', source: 'Jason Webb, GitHub', url: 'https://github.com/jasonwebb/2d-space-colonization-experiments' },
  ],
}

const presets: Preset<BranchingConfig>[] = [
  { value: 'tree', label: 'Tree', settings: { food: 200, reach: 25, eat: 4, starts: 1, from: 'bottom', shape: 'square' } },
  { value: 'veins', label: 'Fine veins', settings: { food: 500, reach: 12, eat: 2, starts: 1, from: 'bottom', shape: 'square' } },
  { value: 'burst', label: 'Burst', settings: { food: 250, reach: 40, eat: 3, starts: 1, from: 'center', shape: 'square' } },
  { value: 'corners', label: 'Four corners', settings: { food: 250, reach: 15, eat: 3, starts: 4, from: 'edges', shape: 'square' } },
  { value: 'patches', label: 'Twenty scattered', settings: { food: 600, reach: 12, eat: 2, starts: 20, from: 'scattered', shape: 'square' } },
  { value: 'grass', label: 'Row of roots', settings: { food: 600, reach: 10, eat: 2, starts: 25, from: 'bottom', shape: 'square' } },
  { value: 'iris', label: 'Ring', settings: { food: 800, reach: 12, eat: 1, starts: 30, from: 'center', shape: 'circle' } },
  { value: 'leaf', label: 'Leaf', settings: { food: 500, reach: 15, eat: 2, starts: 1, from: 'bottom', shape: 'leaf' } },
  { value: 'packed', label: 'Fill a circle', settings: { food: 800, reach: 10, eat: 1, starts: 1, from: 'center', shape: 'circle' } },
]

export function BranchingPage() {
  const { settings, change, presetField } = usePreset<BranchingConfig>({ size: 100, food: 200, reach: 25, eat: 4, starts: 1, from: 'bottom', shape: 'square', seed: 1 }, presets)
  const [speed, setSpeed] = useState(20)
  const [thicken, setThicken] = useState(true)
  const playback = useSimulation(() => new Branching(settings), [settings], speed)
  const { sim, frame, redraw } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { size } = sim.config
      const inside = (v: number) => Math.min(size - 1, Math.max(0, Math.floor(v)))
      const map = new Uint8Array(size * size)
      for (const f of sim.food) map[inside(f.y) * size + inside(f.x)] = 2
      const tips = thicken ? sim.tips() : null
      sim.joints.forEach((joint, n) => {
        const from = sim.joints[Math.max(0, joint.parent)]
        // Like real branches, thickness grows slowly with the number of tips it feeds.
        const width = tips ? Math.min(size * 0.025, (tips[n] - 1) ** 0.5 * 0.3) : 0
        const reach = Math.floor(width)
        eachOnLine(inside(joint.parent < 0 ? joint.x : from.x), inside(joint.parent < 0 ? joint.y : from.y), inside(joint.x), inside(joint.y), (x, y) => {
          for (let dy = -reach; dy <= reach; dy++)
            for (let dx = -reach; dx <= reach; dx++) {
              const [nx, ny] = [x + dx, y + dy]
              if (nx >= 0 && ny >= 0 && nx < size && ny < size && Math.hypot(dx, dy) <= width + 0.3) map[ny * size + nx] = 1
            }
        })
      })
      const colors = [0xffffff, 0x171717, painter.tint(1)]
      painter.pixels((i) => colors[map[i]])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, thicken],
  )
  const feed = (x: number, y: number) => {
    sim.addFood(x + 0.5, y + 0.5)
    redraw()
  }
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} onDraw={feed} label="Black branches growing toward salmon food" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New growth" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Length grown">{sim.joints.length.toLocaleString('en-US')}</Stat>
              <Stat label="Food left">{sim.food.length}</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={120} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <div className="pair">
              <Slider label="Food" min={5} max={800} step={5} value={settings.food} onChange={(food) => change({ food })} />
              <Slider label="Start points" min={1} max={40} value={settings.starts} onChange={(starts) => change({ starts })} />
            </div>
            <Slider label="Reach" min={3} max={60} value={settings.reach} onChange={(reach) => change({ reach })} format={(v) => `${v} squares`} hint="How far away food can pull on a branch." />
            <Slider label="Eating distance" min={1} max={10} value={settings.eat} onChange={(eat) => change({ eat })} format={(v) => (v === 1 ? '1 square' : `${v} squares`)} />
          </div>
          <div className="group">
            <Segmented label="Grow from" value={settings.from} onChange={(from) => change({ from })} options={[{ value: 'bottom', label: 'Bottom' }, { value: 'center', label: 'Center' }, { value: 'edges', label: 'Edges' }, { value: 'scattered', label: 'Scattered' }]} />
            <Segmented label="Scatter food in" value={settings.shape} onChange={(shape) => change({ shape })} options={[{ value: 'square', label: 'Square' }, { value: 'circle', label: 'Circle' }, { value: 'leaf', label: 'Leaf' }]} />
            <Toggle label="Thicken older branches" checked={thicken} onChange={setThicken} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
