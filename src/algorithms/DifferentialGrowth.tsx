import { useCallback, useState } from 'react'
import { Folding, type FoldingConfig } from '../lib/folding.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'differential-growth',
  name: 'Differential growth',
  summary: 'A line keeps getting longer but can’t touch itself, so it buckles and folds until it fills the space.',
  steps: [
    { title: 'Start with a small loop', text: 'The line is a chain of points, each one linked to the next.' },
    { title: 'Add more points', text: 'New points squeeze in at random, so the line gets longer everywhere.' },
    { title: 'Push and pull', text: 'Linked points stay close together. Points from other parts of the line push each other away.' },
    { title: 'Fold to make room', text: 'With nowhere else to go, the line bends into waves, and the waves turn into folds. It stops when the space is full.' },
  ],
  tryThis: [
    { title: 'Change the gap', text: 'A small gap makes tight, busy folds. A large one makes broad, lazy ones.' },
    { title: 'Fill the inside', text: 'Turn on fill. One simple loop still divides the space into just two parts, however folded it gets.' },
    { title: 'Start with several', text: 'Raise “How many”. Each loop grows until it meets the others, and they settle against each other like puzzle pieces.' },
  ],
  wikipedia: { title: 'Morphogenesis, or how living things get their shape', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Morphogenesis' },
  links: [
    { title: 'Differential line', source: 'Inconvergent', url: 'https://inconvergent.net/generative/differential-line/' },
    { title: 'Visual experiments', source: 'Jason Webb, GitHub', url: 'https://github.com/jasonwebb/2d-differential-growth-experiments' },
    { title: 'Floraform, the same idea in jewelry', source: 'Nervous System', url: 'https://n-e-r-v-o-u-s.com/projects/sets/floraform/' },
  ],
}

const presets: Preset<FoldingConfig>[] = [
  { value: 'coral', label: 'Coral', settings: { gap: 5, growth: 2, smooth: 40, start: 'loops', count: 1, shape: 'circle' } },
  { value: 'tight', label: 'Tight folds', settings: { gap: 4, growth: 2, smooth: 40, start: 'loops', count: 1, shape: 'square' } },
  { value: 'three', label: 'Three loops', settings: { gap: 5, growth: 2, smooth: 40, start: 'loops', count: 3, shape: 'square' } },
  { value: 'ten', label: 'Ten loops', settings: { gap: 4, growth: 2, smooth: 40, start: 'loops', count: 10, shape: 'square' } },
  { value: 'waves', label: 'Stack of waves', settings: { gap: 4, growth: 2, smooth: 60, start: 'lines', count: 8, shape: 'circle' } },
  { value: 'thread', label: 'Loose thread', settings: { gap: 6, growth: 2, smooth: 50, start: 'lines', count: 1, shape: 'square' } },
  { value: 'leaf', label: 'Leaf', settings: { gap: 4, growth: 2, smooth: 40, start: 'loops', count: 1, shape: 'leaf' } },
]

/** Everything the line surrounds: whatever can't be reached from outside. */
function surrounded(line: Uint8Array, size: number) {
  const outside = new Uint8Array(line.length)
  const queue: number[] = []
  const visit = (i: number) => {
    if (!line[i] && !outside[i]) (outside[i] = 1), queue.push(i)
  }
  for (let i = 0; i < size; i++) visit(i), visit((size - 1) * size + i), visit(i * size), visit(i * size + size - 1)
  for (const at of queue) {
    const x = at % size
    if (x > 0) visit(at - 1)
    if (x < size - 1) visit(at + 1)
    if (at >= size) visit(at - size)
    if (at < size * (size - 1)) visit(at + size)
  }
  return outside.map((o) => 1 - o)
}

export function DifferentialGrowthPage() {
  const { settings, change, presetField } = usePreset<FoldingConfig>({ size: 100, gap: 5, growth: 2, smooth: 40, start: 'loops', count: 1, shape: 'circle', seed: 1 }, presets)
  const [speed, setSpeed] = useState(25)
  const [fill, setFill] = useState(false)
  const playback = useSimulation(() => new Folding(settings), [settings], speed)
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const line = sim.draw()
      const inside = fill ? surrounded(line, sim.config.size) : line
      const accent = painter.tint(1)
      painter.pixels((i) => (line[i] ? (fill ? 0x171717 : sim.finished ? 0x171717 : accent) : inside[i] ? 0x171717 : 0xffffff))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, fill],
  )
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} label="A long line folded up to fill the space without touching itself" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New growth" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Line length">{Math.round(sim.length).toLocaleString('en-US')}</Stat>
              <Stat label="Steps">{sim.steps}</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={60} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Gap" min={3} max={12} step={0.5} value={settings.gap} onChange={(gap) => change({ gap })} format={(v) => `${v.toFixed(1)} squares`} hint="How far the line stays from itself." />
            <div className="pair">
              <Slider label="Growth" min={0.5} max={8} step={0.5} value={settings.growth} onChange={(growth) => change({ growth })} format={(v) => `${v.toFixed(1)}%`} />
              <Slider label="Smoothness" min={0} max={100} value={settings.smooth} onChange={(smooth) => change({ smooth })} format={(v) => `${v}%`} />
            </div>
            <Segmented label="Start with" value={settings.start} onChange={(start) => change({ start })} options={[{ value: 'loops', label: 'Loops' }, { value: 'lines', label: 'Lines' }]} />
            <Slider label="How many" min={1} max={20} value={settings.count} onChange={(count) => change({ count })} />
            <Segmented label="Stay inside" value={settings.shape} onChange={(shape) => change({ shape })} options={[{ value: 'square', label: 'Square' }, { value: 'circle', label: 'Circle' }, { value: 'leaf', label: 'Leaf' }]} />
          </div>
          <div className="group">
            <Toggle label="Fill the inside" checked={fill} onChange={setFill} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
