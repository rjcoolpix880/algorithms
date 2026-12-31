import { useCallback, useState } from 'react'
import { randomSeed } from '../lib/random.ts'
import { ReactionDiffusion, type ReactionConfig } from '../lib/reactionDiffusion.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'reaction-diffusion',
  name: 'Reaction-diffusion',
  summary: 'Two chemicals spread and react, and make patterns like coral or animal skin. Draw on the grid to add more.',
  steps: [
    { title: 'Fill the grid with food', text: 'Every square starts full of one chemical, the food. A few drops of a second one, the grower, are added.' },
    { title: 'Let them react', text: 'Where the two meet, the grower eats the food and makes more of itself.' },
    { title: 'Let them spread', text: 'Both leak into neighboring squares. Food spreads twice as fast, so it keeps arriving from the sides.' },
    { title: 'Feed and remove', text: 'A little food is added everywhere and a little grower is removed. The balance between the two decides the pattern.' },
  ],
  tryThis: [
    { title: 'Nudge feed and remove', text: 'Tiny changes matter. From Coral, raise Remove to 0.0635 and the maze loosens into separate worms. At 0.0660 it shrinks to a few spots.' },
    { title: 'Look underneath', text: 'Switch the view to Amount to see how much grower is in each square, rather than just black or white.' },
    { title: 'Draw a line', text: 'Drag across an empty area and watch the line split, bend and fill the space.' },
  ],
  wikipedia: { title: 'Reaction–diffusion system', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Reaction%E2%80%93diffusion_system' },
  links: [
    { title: 'Reaction-diffusion tutorial', source: 'Karl Sims', url: 'https://www.karlsims.com/rd.html' },
    { title: 'A map of every Gray-Scott pattern', source: 'Robert Munafo', url: 'https://mrob.com/pub/comp/xmorphia/' },
  ],
}

const presets: Preset<ReactionConfig>[] = [
  { value: 'coral', label: 'Coral', settings: { feed: 0.0545, kill: 0.062 } },
  { value: 'maze', label: 'Maze', settings: { feed: 0.029, kill: 0.057 } },
  { value: 'spots', label: 'Spots', settings: { feed: 0.03, kill: 0.062 } },
  { value: 'holes', label: 'Holes', settings: { feed: 0.039, kill: 0.058 } },
  { value: 'restless', label: 'Restless', settings: { feed: 0.018, kill: 0.051 } },
]
/** Above this much grower, a square counts as filled. */
const FILLED = 0.18

export function ReactionDiffusionPage() {
  const { settings, change, presetField } = usePreset<ReactionConfig>({ size: 100, feed: 0.0545, kill: 0.062, scale: 0.6, drops: 6, seed: 1 }, presets)
  const [speed, setSpeed] = useState(600)
  const [view, setView] = useState<'pattern' | 'amount'>('pattern')
  const playback = useSimulation(() => new ReactionDiffusion(settings), [settings], speed)
  const { sim, frame, redraw } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { growth } = sim
      if (view === 'amount') {
        painter.pixels((i) => painter.tint(Math.min(1, growth[i] / 0.35)))
        return
      }
      // A salmon rim marks the edge, where the reaction is busiest.
      const rim = painter.tint(1)
      painter.pixels((i) => (growth[i] > FILLED + 0.05 ? 0x171717 : growth[i] > FILLED - 0.03 ? rim : 0xffffff))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, view],
  )
  const draw = (x: number, y: number) => {
    sim.drop(x, y)
    redraw()
  }
  const shuffle = () => change({ seed: randomSeed() })
  const filled = sim.growth.reduce((sum, v) => sum + (v > FILLED ? 1 : 0), 0) / sim.growth.length

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} onDraw={draw} label="Pattern made by two reacting chemicals" />}
      transport={<PlaybackBar playback={playback} stepBy={10} skipBy={2000} shuffleLabel="New start" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Steps">{sim.steps.toLocaleString('en-US')}</Stat>
              <Stat label="Filled">{Math.round(filled * 100)}%</Stat>
            </dl>
            <Segmented label="View" value={view} onChange={setView} options={[{ value: 'pattern', label: 'Pattern' }, { value: 'amount', label: 'Amount' }]} />
            <div className="pair">
              <Slider label="Speed" min={60} max={3000} step={60} value={speed} onChange={setSpeed} format={(v) => `${v.toLocaleString('en-US')}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Feed" min={0.01} max={0.08} step={0.0005} value={settings.feed} onChange={(feed) => change({ feed })} format={(v) => v.toFixed(4)} hint="How fast food is added." />
            <Slider label="Remove" min={0.045} max={0.07} step={0.0005} value={settings.kill} onChange={(kill) => change({ kill })} format={(v) => v.toFixed(4)} hint="How fast the grower is taken away." />
          </div>
          <div className="group">
            <div className="pair">
              <Slider label="Scale" min={0.3} max={1} step={0.05} value={settings.scale} onChange={(scale) => change({ scale })} format={(v) => `${Math.round(v * 100)}%`} />
              <Slider label="Drops" min={1} max={20} value={settings.drops} onChange={(drops) => change({ drops })} />
            </div>
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
