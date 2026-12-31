import { useCallback, useState } from 'react'
import { CirclePacking, type PackingConfig } from '../lib/circlePacking.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Select, Slider, Stat } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'circle-packing',
  name: 'Circle packing',
  summary: 'Drop circles at random and let each one grow until it bumps into something. Click to add your own.',
  steps: [
    { title: 'Pick a random spot', text: 'If there’s room for even the smallest circle, one starts there. If not, try somewhere else.' },
    { title: 'Grow', text: 'Every new circle, shown in salmon, gets a little bigger with each step.' },
    { title: 'Stop on contact', text: 'A circle stops when it reaches a neighbor, the edge or the largest size. Then it turns black.' },
    { title: 'Fill the gaps', text: 'Later circles only find small gaps, so they stay small. Once no spot works many times in a row, it’s full.' },
  ],
  tryThis: [
    { title: 'Allow giants', text: 'Raise the largest size. A few early circles take over, and tiny ones fill in around them.' },
    { title: 'Make them all alike', text: 'Set smallest and largest close together for an even field of dots.' },
    { title: 'Place some yourself', text: 'Reset, then click a few spots before pressing play. Your circles get the first pick of the space.' },
  ],
  wikipedia: { title: 'Circle packing', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Circle_packing' },
  links: [{ title: 'Animated circle packing', source: 'The Coding Train, video', url: 'https://thecodingtrain.com/challenges/50-animated-circle-packing' }],
}

const presets: Preset<PackingConfig>[] = [
  { value: 'mixed', label: 'Mixed', settings: { circles: 200, smallest: 1.5, largest: 10, gap: 1 } },
  { value: 'giants', label: 'Giants', settings: { circles: 300, smallest: 1, largest: 25, gap: 1 } },
  { value: 'even', label: 'Even dots', settings: { circles: 300, smallest: 2.5, largest: 3, gap: 1 } },
  { value: 'airy', label: 'Airy', settings: { circles: 60, smallest: 2, largest: 7, gap: 3 } },
]
const squares = (v: number) => v.toFixed(1)

export function CirclePackingPage() {
  const { settings, change, presetField } = usePreset<PackingConfig>({ size: 75, circles: 200, smallest: 1.5, largest: 10, gap: 1, seed: 1 }, presets)
  const [speed, setSpeed] = useState(30)
  const playback = useSimulation(() => new CirclePacking(settings), [settings], speed)
  const { sim, frame, redraw } = playback
  const cover = sim.cover()
  const covered = cover.reduce((sum, c) => sum + (c >= 0 ? 1 : 0), 0) / cover.length

  const paint = useCallback(
    (painter: Painter) => {
      const map = sim.cover()
      const growing = painter.tint(1)
      painter.pixels((i) => (map[i] < 0 ? 0xffffff : sim.circles[map[i]].growing ? growing : 0x171717))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const plant = (x: number, y: number) => {
    if (sim.plant(x + 0.5, y + 0.5)) redraw()
  }
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} onDraw={plant} label={`${sim.circles.length} circles packed together without touching`} />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New packing" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Circles">{sim.circles.length}</Stat>
              <Stat label="Covered">{Math.round(covered * 100)}%</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={120} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Smallest" min={0.5} max={10} step={0.5} value={settings.smallest} format={squares} onChange={(smallest) => change({ smallest, largest: Math.max(smallest, settings.largest) })} />
            <Slider label="Largest" min={0.5} max={30} step={0.5} value={settings.largest} format={squares} onChange={(largest) => change({ largest, smallest: Math.min(largest, settings.smallest) })} hint="Measured from center to edge, in squares." />
            <Slider label="Gap" min={0} max={6} step={0.5} value={settings.gap} format={squares} onChange={(gap) => change({ gap })} />
            <Slider label="Most circles" min={1} max={400} value={settings.circles} onChange={(circles) => change({ circles })} />
          </div>
          <div className="group">
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
