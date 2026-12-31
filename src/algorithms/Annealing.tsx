import { useCallback, useState } from 'react'
import { Annealing, type AnnealingConfig } from '../lib/annealing.ts'
import { eachOnLine } from '../lib/grid.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Select, Slider, Stat } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'simulated-annealing',
  name: 'Simulated annealing',
  summary: 'Untangle a round trip by trying random changes, and allow some bad ones early on so it doesn’t get stuck.',
  steps: [
    { title: 'Start with a mess', text: 'Visit every stop in a random order and return to the first. The lines cross all over the place.' },
    { title: 'Try a small change', text: 'Pick two links at random, and reconnect them the other way around.' },
    { title: 'Keep it, or not', text: 'A shorter route is always kept. A longer one is sometimes kept too, and more often while the heat is high.' },
    { title: 'Cool down', text: 'Heat drops with every try. Early on it explores freely, and by the end it only accepts improvements.' },
  ],
  tryThis: [
    { title: 'Take away the heat', text: 'With no heat it never takes a step back, so it can lock into a route that’s good, but not the best.' },
    { title: 'Rush it', text: 'Pick Cooled too fast. There isn’t enough time to untangle everything, and crossings get left behind.' },
    { title: 'Compare the results', text: 'Use Skip to the end with a few presets on the same seed, and note the length each one reaches.' },
  ],
  wikipedia: { title: 'Simulated annealing', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Simulated_annealing' },
  links: [
    { title: 'The traveling salesman with simulated annealing', source: 'Todd W. Schneider', url: 'https://toddwschneider.com/posts/traveling-salesman-with-simulated-annealing-r-and-shiny/' },
    { title: 'Travelling salesman problem', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Travelling_salesman_problem' },
  ],
}

const presets: Preset<AnnealingConfig>[] = [
  { value: 'balanced', label: 'Balanced', settings: { stops: 40, heat: 30, tries: 20000 } },
  { value: 'none', label: 'No heat', settings: { stops: 40, heat: 0, tries: 20000 } },
  { value: 'rushed', label: 'Cooled too fast', settings: { stops: 40, heat: 30, tries: 1000 } },
  { value: 'big', label: 'Many stops', settings: { stops: 90, heat: 30, tries: 80000 } },
]
const speedFrom = (slider: number) => Math.round(10 * 10 ** (slider / 25))
const count = (n: number) => n.toLocaleString('en-US')

export function AnnealingPage() {
  const { settings, change, presetField } = usePreset<AnnealingConfig>({ size: 75, stops: 40, heat: 30, tries: 20000, seed: 1 }, presets)
  const [speed, setSpeed] = useState(58)
  const playback = useSimulation(() => new Annealing(settings), [settings], speedFrom(speed))
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { size } = sim.config
      const map = new Uint8Array(size * size)
      sim.route.forEach((a, i) => {
        const b = sim.route[(i + 1) % sim.route.length]
        const lit = sim.latest?.includes(i) ? 2 : 1
        eachOnLine(a.x, a.y, b.x, b.y, (x, y) => (map[y * size + x] = Math.max(map[y * size + x], lit)))
      })
      const colors = [0xffffff, 0x171717, painter.tint(1)]
      painter.pixels((i) => colors[map[i]])
      const { ctx, cell, accent } = painter
      // Stops are framed squares, larger than the lines that join them.
      for (const { x, y } of sim.route) {
        const half = cell * 1.5
        ctx.fillStyle = '#171717'
        ctx.fillRect((x + 0.5) * cell - half, (y + 0.5) * cell - half, half * 2, half * 2)
        ctx.fillStyle = accent
        ctx.fillRect((x + 0.5) * cell - half * 0.6, (y + 0.5) * cell - half * 0.6, half * 1.2, half * 1.2)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} label="Round trip joining every stop, with the latest change in salmon" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New stops" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Length">{Math.round(sim.length)}</Stat>
              <Stat label="At the start">{Math.round(sim.startLength)}</Stat>
              <Stat label="Heat">{sim.heat.toFixed(1)}</Stat>
            </dl>
            <dl className="stats across">
              <Stat label="Changes tried">{count(sim.steps)}</Stat>
              <Stat label="Bad ones kept">{count(sim.worseKept)}</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={0} max={100} value={speed} onChange={setSpeed} format={(v) => `${count(speedFrom(v))}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Stops" min={4} max={120} value={settings.stops} onChange={(stops) => change({ stops })} />
            <Slider label="Starting heat" min={0} max={100} value={settings.heat} onChange={(heat) => change({ heat })} hint="How willing it is to accept a longer route at first." />
            <Slider label="Changes to try" min={500} max={100000} step={500} value={settings.tries} onChange={(tries) => change({ tries })} format={count} hint="More tries means slower cooling." />
          </div>
          <div className="group">
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
