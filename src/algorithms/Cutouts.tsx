import { useCallback, useState } from 'react'
import { Cutout, type CutoutConfig } from '../lib/cutout.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'cutouts',
  name: 'Cutouts',
  summary: 'Cut as many holes as you can out of one sheet, without anything falling out or hanging by a thread.',
  steps: [
    { title: 'Start with a solid sheet', text: 'Black is material, like a sheet of steel or paper. White is cut away.' },
    { title: 'Cut a little at a time', text: 'Holes start in random places and grow one small cut at a time. The hole being cut is salmon.' },
    { title: 'Check it’s still one piece', text: 'Imagine sliding a block, as wide as the thinnest strip, over the sheet. If it can’t reach everything without crossing a hole, undo the cut.' },
    { title: 'Check nothing is overloaded', text: 'Work out how much weight passes through every square on its way to the held edge. If a finished hole puts too much on one spot, fill it back in. Load is measured against the uncut sheet. It’s an estimate, not a real strength test.' },
  ],
  tryThis: [
    { title: 'Look at the load', text: 'Switch the view to Load. The brightest squares are holding up the most, and black ones barely anything.' },
    { title: 'Remove the safety net', text: 'Set thinnest strip to 1 and load limit to the top. It’s still one piece, but big areas now hang from tiny links.' },
    { title: 'Hang it from the top', text: 'Switch held by to Top edge. Weight has further to travel, so watch where it gathers in the Load view.' },
  ],
  wikipedia: { title: 'Topology optimization', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Topology_optimization' },
  links: [
    { title: 'Laser cutting', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Laser_cutting' },
    { title: 'Percolation theory, or when things stay connected', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Percolation_theory' },
  ],
}

const presets: Preset<CutoutConfig>[] = [
  { value: 'worms', label: 'Winding cuts', settings: { holes: 'worms', cut: 2, bar: 2, longest: 60, limit: 4, amount: 60 } },
  { value: 'lace', label: 'Fine lace', settings: { holes: 'worms', cut: 1, bar: 1, longest: 25, limit: 6, amount: 60 } },
  { value: 'slots', label: 'Slots', settings: { holes: 'slots', cut: 2, bar: 2, longest: 14, limit: 4, amount: 60 } },
  { value: 'blobs', label: 'Rough holes', settings: { holes: 'blobs', cut: 2, bar: 2, longest: 25, limit: 4, amount: 60 } },
  { value: 'blocks', label: 'Boxes', settings: { holes: 'blocks', cut: 2, bar: 2, longest: 10, limit: 4, amount: 70 } },
]

export function CutoutsPage() {
  const { settings, change, presetField } = usePreset<CutoutConfig>({ size: 50, holes: 'worms', cut: 2, bar: 2, longest: 60, amount: 60, limit: 4, held: 'edges', seed: 1 }, presets)
  const [speed, setSpeed] = useState(60)
  const [view, setView] = useState<'sheet' | 'load'>('sheet')
  const playback = useSimulation(() => new Cutout(settings), [settings], speed)
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const cutting = new Set(sim.current?.squares)
      const accent = painter.tint(1)
      const most = sim.solidMost * sim.strain
      painter.pixels((i) => {
        if (cutting.has(i)) return view === 'load' ? 0xffffff : accent
        if (sim.cut[i]) return 0xffffff
        if (view === 'sheet') return 0x000000
        // From black where almost nothing passes, up to salmon at the busiest square.
        const heat = Math.min(1, sim.load[i] / most) ** 0.8
        return [16, 8, 0].reduce((color, shift) => color | (Math.round(((accent >> shift) & 255) * heat) << shift), 0)
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, view],
  )
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} label="Black sheet with white holes, all still in one piece" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New sheet" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <Segmented label="View" value={view} onChange={setView} options={[{ value: 'sheet', label: 'Sheet' }, { value: 'load', label: 'Load' }]} />
            <dl className="stats across">
              <Stat label="Holes">{sim.count}</Stat>
              <Stat label="Cut away">{Math.round((sim.removed / sim.cut.length) * 100)}%</Stat>
              <Stat label="Heaviest load">{sim.strain.toFixed(1)}×</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={5} max={600} step={5} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Segmented label="Holes" value={settings.holes} onChange={(holes) => change({ holes })} options={[{ value: 'worms', label: 'Winding' }, { value: 'slots', label: 'Slots' }, { value: 'blobs', label: 'Rough' }, { value: 'blocks', label: 'Blocks' }]} />
            <div className="pair">
              <Slider label="Thinnest strip" min={1} max={8} value={settings.bar} onChange={(bar) => change({ bar })} />
              <Slider label="Cut width" min={1} max={6} value={settings.cut} onChange={(cut) => change({ cut })} />
            </div>
            <div className="pair">
              <Slider label="Load limit" min={1.5} max={12} step={0.5} value={settings.limit} onChange={(limit) => change({ limit })} format={(v) => `${v.toFixed(1)}×`} />
              <Slider label="Longest cut" min={3} max={150} value={settings.longest} onChange={(longest) => change({ longest })} />
            </div>
          </div>
          <div className="group">
            <div className="pair">
              <Select label="Held by" value={settings.held} onChange={(held) => change({ held })} options={[{ value: 'edges', label: 'All edges' }, { value: 'top', label: 'Top edge' }]} />
              <Slider label="Stop at" min={5} max={80} value={settings.amount} onChange={(amount) => change({ amount })} format={(v) => `${v}%`} />
            </div>
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
