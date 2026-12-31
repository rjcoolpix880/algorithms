import { useCallback, useState } from 'react'
import { SlimeMold, type SlimeConfig } from '../lib/slimeMold.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Select, Slider, Stat } from '../ui/controls.tsx'
import { fillSquare, PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'slime-mold',
  name: 'Slime mold',
  summary: 'Hundreds of walkers follow each other’s scent, and a network appears between the food. Draw to add food.',
  steps: [
    { title: 'Release the walkers', text: 'Hundreds of tiny walkers start in random places, facing random ways. The black lines are the scent they leave.' },
    { title: 'Smell ahead', text: 'Each walker checks three spots in front of it: left, middle and right. It turns toward the strongest scent.' },
    { title: 'Step and leave a trail', text: 'It moves forward and drops a little scent, unless another walker is in the way. Food, in salmon, keeps giving off scent too.' },
    { title: 'Let it fade', text: 'Scent spreads and fades all the time. Busy paths are kept alive, and quiet ones disappear.' },
  ],
  tryThis: [
    { title: 'Move the food', text: 'Draw a few new pieces of food and give the network time to reroute itself.' },
    { title: 'Smell further ahead', text: 'Raising smell distance opens the mesh up into bigger loops. Lowering it packs the lines together.' },
    { title: 'Change the fade', text: 'With slow fading, old paths linger and the lines get thick. With fast fading, only busy routes survive.' },
  ],
  wikipedia: { title: 'Slime mold', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Slime_mold' },
  links: [
    { title: 'Physarum, the same idea with millions of walkers', source: 'Sage Jenson', url: 'https://cargocollective.com/sagejenson/physarum' },
    { title: 'Physarum polycephalum, the real thing', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Physarum_polycephalum' },
  ],
}

const presets: Preset<SlimeConfig>[] = [
  { value: 'network', label: 'Network', settings: { walkers: 1000, ahead: 7, spread: 30, turn: 45, fade: 10, food: 8 } },
  { value: 'mesh', label: 'Fine mesh', settings: { walkers: 1500, ahead: 4, spread: 45, turn: 45, fade: 15, food: 0 } },
  { value: 'loops', label: 'Big loops', settings: { walkers: 2000, ahead: 15, spread: 25, turn: 45, fade: 10, food: 0 } },
  { value: 'ribbons', label: 'Ribbons', settings: { walkers: 2000, ahead: 6, spread: 90, turn: 45, fade: 10, food: 0 } },
]
const degrees = (v: number) => `${v}°`

export function SlimeMoldPage() {
  const { settings, change, presetField } = usePreset<SlimeConfig>({ size: 100, walkers: 1000, ahead: 7, spread: 30, turn: 45, fade: 10, food: 8, seed: 1 }, presets)
  const [speed, setSpeed] = useState(30)
  const playback = useSimulation(() => new SlimeMold(settings), [settings], speed)
  const { sim, frame, redraw } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { size } = sim.config
      painter.pixels((i) => Math.round(255 - 232 * Math.min(1, sim.trail[i] / 0.5)) * 0x010101)
      const { ctx, cell, accent } = painter
      ctx.fillStyle = accent
      for (const i of sim.food)
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) fillSquare(ctx, cell, Math.min(size - 1, (i % size) + dx), Math.min(size - 1, Math.floor(i / size) + dy))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const feed = (x: number, y: number, first: boolean) => {
    // Space food out along a drag, rather than laying down a solid line.
    const near = [...sim.food].some((i) => Math.hypot((i % settings.size) - x, Math.floor(i / settings.size) - y) < 8)
    if (near && !first) return
    sim.food.add(y * settings.size + x)
    redraw()
  }
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} onDraw={feed} label="Network of dark trails linking salmon food" />}
      transport={<PlaybackBar playback={playback} skipBy={300} shuffleLabel="New start" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Steps">{sim.steps.toLocaleString('en-US')}</Stat>
              <Stat label="Food">{sim.food.size}</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={120} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Walkers" min={50} max={4000} step={50} value={settings.walkers} onChange={(walkers) => change({ walkers })} format={(v) => v.toLocaleString('en-US')} />
            <Slider label="Smell distance" min={1} max={25} value={settings.ahead} onChange={(ahead) => change({ ahead })} format={(v) => (v === 1 ? '1 square' : `${v} squares`)} />
            <div className="pair">
              <Slider label="Smell angle" min={5} max={120} step={5} value={settings.spread} onChange={(spread) => change({ spread })} format={degrees} />
              <Slider label="Turn" min={5} max={120} step={5} value={settings.turn} onChange={(turn) => change({ turn })} format={degrees} />
            </div>
            <Slider label="Fade" min={2} max={40} value={settings.fade} onChange={(fade) => change({ fade })} format={(v) => `${v}%`} hint="How much scent is lost with every step." />
          </div>
          <div className="group">
            <Slider label="Food" min={0} max={20} value={settings.food} onChange={(food) => change({ food })} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
