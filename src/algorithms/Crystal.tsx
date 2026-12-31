import { useCallback, useState } from 'react'
import { Crystal, type CrystalConfig } from '../lib/crystal.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'crystal-growth',
  name: 'Crystal growth',
  summary: 'Drifters wander at random and freeze where they touch. Together they build frost, coral and lightning.',
  steps: [
    { title: 'Plant a seed', text: 'One frozen square waits in the middle. You can also start from the bottom, from all four edges, or from many scattered seeds.' },
    { title: 'Send in a drifter', text: 'It starts some distance away and takes random steps. Its path is shown in light salmon.' },
    { title: 'Freeze on contact', text: 'When it touches the crystal, it sticks and becomes part of it. Then the next drifter sets off.' },
    { title: 'Tips win', text: 'Drifters bump into the outer tips before they can find a way inside. So tips keep growing, and the gaps between them stay open.' },
  ],
  tryThis: [
    { title: 'Make it less sticky', text: 'At 5%, drifters bounce around before they freeze. They get deeper into the gaps, and the crystal grows thick and mossy.' },
    { title: 'Add some pull', text: 'Pull draws drifters straight in, so they fill the gaps too. A little goes a long way.' },
    { title: 'Scatter some seeds', text: 'Pick Many seeds, then change how many there are. Each crystal stops growing toward its neighbors, so the gaps between them never close.' },
    { title: 'Grow a forest', text: 'Start from the bottom. A few tall trees soon shade out the shorter ones.' },
  ],
  wikipedia: { title: 'Diffusion-limited aggregation', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Diffusion-limited_aggregation' },
  links: [
    { title: 'Diffusion-limited aggregation', source: 'Paul Bourke', url: 'https://paulbourke.net/fractals/dla/' },
    { title: 'Coding it from scratch', source: 'The Coding Train, video', url: 'https://thecodingtrain.com/challenges/34-diffusion-limited-aggregation' },
    { title: 'Visual experiments', source: 'Jason Webb, GitHub', url: 'https://github.com/jasonwebb/2d-diffusion-limited-aggregation-experiments' },
  ],
}

const presets: Preset<CrystalConfig>[] = [
  { value: 'frost', label: 'Frost', settings: { from: 'center', sticky: 100, pull: 0 } },
  { value: 'moss', label: 'Moss', settings: { from: 'center', sticky: 5, pull: 0 } },
  { value: 'forest', label: 'Forest', settings: { from: 'bottom', sticky: 100, pull: 0 } },
  { value: 'window', label: 'Frosted window', settings: { from: 'edges', sticky: 100, pull: 0 } },
  { value: 'garden', label: 'Many seeds', settings: { from: 'scattered', seeds: 20, sticky: 100, pull: 0 } },
  { value: 'burst', label: 'Burst', settings: { from: 'center', sticky: 100, pull: 25 } },
]

export function CrystalPage() {
  const { settings, change, presetField } = usePreset<CrystalConfig>({ size: 100, from: 'center', seeds: 20, sticky: 100, pull: 0, pieces: 4000, seed: 1 }, presets)
  const [speed, setSpeed] = useState(40)
  const [showPath, setShowPath] = useState(true)
  const playback = useSimulation(() => new Crystal(settings), [settings], speed)
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const path = new Set(showPath && !sim.finished ? sim.path : [])
      const latest = sim.finished ? -1 : sim.path.at(-1)
      const [strong, soft] = [painter.tint(1), painter.tint(0.35)]
      painter.pixels((i) => (i === latest ? strong : sim.solid[i] ? 0x171717 : path.has(i) ? soft : 0xffffff))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, showPath],
  )
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} label="Black branching crystal made of frozen drifters" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New crystal" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Frozen">{sim.count.toLocaleString('en-US')}</Stat>
              <Stat label="Last trip">{Math.max(0, sim.path.length - 1).toLocaleString('en-US')} steps</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={300} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Segmented label="Grow from" value={settings.from} onChange={(from) => change({ from })} options={[{ value: 'center', label: 'Center' }, { value: 'bottom', label: 'Bottom' }, { value: 'edges', label: 'Edges' }, { value: 'scattered', label: 'Scattered' }]} />
            <div className="pair">
              <Slider label="Seeds" min={1} max={60} value={settings.seeds} onChange={(seeds) => change({ seeds })} off={settings.from !== 'scattered'} />
              <Slider label="Most pieces" min={50} max={5000} step={50} value={settings.pieces} onChange={(pieces) => change({ pieces })} format={(v) => v.toLocaleString('en-US')} />
            </div>
            <Slider label="Stickiness" min={2} max={100} value={settings.sticky} onChange={(sticky) => change({ sticky })} format={(v) => `${v}%`} hint="Chance of freezing on each touch." />
            <Slider label="Pull" min={0} max={80} value={settings.pull} onChange={(pull) => change({ pull })} format={(v) => `${v}%`} hint="How often a drifter steps straight toward the start." />
          </div>
          <div className="group">
            <Toggle label="Show the last path" checked={showPath} onChange={setShowPath} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
