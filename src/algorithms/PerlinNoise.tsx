import { useCallback, useState } from 'react'
import { PerlinNoise, type NoiseConfig } from '../lib/perlinNoise.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Toggle } from '../ui/controls.tsx'
import { drawArrow } from '../ui/arrow.ts'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'perlin-noise',
  name: 'Perlin noise',
  summary: 'Smooth randomness that rolls like hills or clouds, where nearby squares always have similar values.',
  steps: [
    { title: 'Lay out some arrows', text: 'Place arrows on a wide, regular grid. Each one points in a random direction.' },
    { title: 'Give each square a value', text: 'Squares an arrow points toward get darker. Squares behind it get lighter.' },
    { title: 'Blend between arrows', text: 'Every square sits between four arrows and smoothly mixes what they say, so there are no hard edges.' },
    { title: 'Add finer layers', text: 'Repeat with arrows twice as close together and half as strong, then add it on top. Big hills gain small bumps.' },
  ],
  tryThis: [
    { title: 'Watch the arrows', text: 'As each arrow turns, the dark side swings around with it. That’s the whole trick.' },
    { title: 'Stack up layers', text: 'Go from 1 layer to 5. The big shapes stay where they are, and the edges get more and more rugged.' },
    { title: 'Cut it in two', text: 'Switch the view to Cut and move the cutoff, like water rising and falling over an island.' },
  ],
  wikipedia: { title: 'Perlin noise', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Perlin_noise' },
  links: [{ title: 'Making maps with noise functions', source: 'Red Blob Games', url: 'https://www.redblobgames.com/maps/terrain-from-noise/' }],
}

const presets: Preset<NoiseConfig>[] = [
  { value: 'hills', label: 'Rolling hills', settings: { spacing: 12, layers: 1, roughness: 50 } },
  { value: 'islands', label: 'Rugged islands', settings: { spacing: 25, layers: 5, roughness: 55 } },
  { value: 'broad', label: 'One big slope', settings: { spacing: 40, layers: 1, roughness: 50 } },
  { value: 'static', label: 'Close to static', settings: { spacing: 3, layers: 1, roughness: 50 } },
]
const BANDS = 8

export function PerlinNoisePage() {
  const { settings, change, presetField } = usePreset<NoiseConfig>({ size: 75, spacing: 12, layers: 1, roughness: 50, seed: 1 }, presets)
  const [speed, setSpeed] = useState(15)
  const [view, setView] = useState<'bands' | 'smooth' | 'cut'>('bands')
  const [cutoff, setCutoff] = useState(50)
  const [showArrows, setShowArrows] = useState(true)
  const playback = useSimulation(() => new PerlinNoise(settings), [settings], speed)
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { size, spacing } = sim.config
      const field = sim.field()
      const gray = (dark: number) => Math.round(255 - 255 * dark) * 0x010101
      painter.pixels((i) => {
        if (view === 'cut') return field[i] * 100 > cutoff ? 0x171717 : 0xffffff
        return view === 'smooth' ? gray(field[i]) : gray(Math.min(BANDS - 1, Math.floor(field[i] * BANDS)) / (BANDS - 1))
      })
      if (!showArrows || spacing < 5) return
      const { ctx, cell, accent } = painter
      const reach = Math.min(spacing * 0.32, 6) * cell
      for (let y = 0; y * spacing <= size; y++)
        for (let x = 0; x * spacing <= size; x++) {
          const angle = sim.arrow(x, y)
          const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach]
          const [px, py] = [x * spacing * cell, y * spacing * cell]
          drawArrow(ctx, px - dx, py - dy, px + dx, py + dy, accent, reach * 0.6)
        }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, view, cutoff, showArrows],
  )
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} label="Smoothly varying shades of gray, with an arrow at each control point" />}
      transport={<PlaybackBar playback={playback} skipBy={0} shuffleLabel="New noise" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <Segmented label="View" value={view} onChange={setView} options={[{ value: 'bands', label: 'Bands' }, { value: 'smooth', label: 'Smooth' }, { value: 'cut', label: 'Cut' }]} />
            {view === 'cut' && <Slider label="Cutoff" min={10} max={90} value={cutoff} onChange={setCutoff} format={(v) => `${v}%`} />}
            <Toggle label="Show arrows" checked={showArrows} onChange={setShowArrows} />
            <div className="pair">
              <Slider label="Speed" min={1} max={60} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Arrow spacing" min={2} max={50} value={settings.spacing} onChange={(spacing) => change({ spacing })} format={(v) => `${v} squares`} hint={settings.spacing < 5 ? 'Arrows are hidden when they get this close.' : 'Wider spacing makes bigger, smoother shapes.'} />
            <Slider label="Layers" min={1} max={6} value={settings.layers} onChange={(layers) => change({ layers })} />
            <Slider label="Roughness" min={10} max={90} value={settings.roughness} onChange={(roughness) => change({ roughness })} format={(v) => `${v}%`} hint="How strong each finer layer is next to the one before. Arrows show the first layer only." off={settings.layers === 1} />
          </div>
          <div className="group">
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
