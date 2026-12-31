import { useCallback, useState } from 'react'
import { Genetic, type GeneticConfig } from '../lib/genetic.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat } from '../ui/controls.tsx'
import { fillSquare, PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'genetic-algorithm',
  name: 'Genetic algorithm',
  summary: 'Breed better and better answers. Darker squares score higher, and the salmon candidates are looking for the darkest one.',
  steps: [
    { title: 'Start with random guesses', text: 'Each salmon square is a candidate answer. It is made of just two numbers: how far across, and how far down.' },
    { title: 'Score them', text: 'The darker the square a candidate sits on, the better it scores. Candidates only know their own score, never the whole map.' },
    { title: 'Breed the best', text: 'A few candidates compete and the winner becomes a parent. Each child takes its two numbers from two parents.' },
    { title: 'Add small changes', text: 'Now and then a child’s number is nudged at random. That mutation is how new answers get found. Then score again.' },
  ],
  tryThis: [
    { title: 'Turn off mutation', text: 'Pick No mutation. The candidates only reshuffle numbers they already have, so they usually settle short of the top.' },
    { title: 'Raise the competition', text: 'With many rivals, a few early winners take over. It climbs quickly, but can crowd onto the wrong hill.' },
    { title: 'Start in a corner', text: 'Everyone begins in one place and has to travel. With small jumps, they may get stuck on the first hill they find.' },
  ],
  wikipedia: { title: 'Genetic algorithm', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Genetic_algorithm' },
  links: [
    { title: 'Evolutionary principles applied to problem solving', source: 'David Rutten', url: 'https://ieatbugsforbreakfast.com/2011/03/04/epatps01/' },
    { title: 'Evolutionary computing', source: 'The Nature of Code', url: 'https://natureofcode.com/genetic-algorithms/' },
  ],
}

const presets: Preset<GeneticConfig>[] = [
  { value: 'balanced', label: 'Balanced', settings: { population: 24, rivals: 2, mutation: 20, jump: 2, start: 'spread' } },
  { value: 'none', label: 'No mutation', settings: { population: 24, rivals: 2, mutation: 0, jump: 2, start: 'spread' } },
  { value: 'wild', label: 'Too much mutation', settings: { population: 24, rivals: 2, mutation: 100, jump: 15, start: 'spread' } },
  { value: 'tiny', label: 'Tiny population', settings: { population: 4, rivals: 2, mutation: 20, jump: 2, start: 'spread' } },
  { value: 'corner', label: 'Start in a corner', settings: { population: 30, rivals: 2, mutation: 20, jump: 3, start: 'corner' } },
]
const BANDS = 9
const score = (v: number) => `${(v * 100).toFixed(0)}%`

export function GeneticPage() {
  const { settings, change, presetField } = usePreset<GeneticConfig>(
    { size: 50, population: 24, rivals: 2, mutation: 20, jump: 2, hills: 6, start: 'spread', seed: 4 }, presets,
  )
  const [speed, setSpeed] = useState(3)
  const playback = useSimulation(() => new Genetic(settings), [settings], speed)
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { size } = sim.config
      // Flat bands of gray read like contour lines on a map.
      painter.pixels((i) => {
        const band = Math.min(BANDS - 1, Math.floor(sim.land[i] * BANDS)) / (BANDS - 1)
        return Math.round(255 - band * 255) * 0x010101
      })
      const { ctx, cell, accent } = painter
      ctx.fillStyle = accent
      for (const c of sim.population) fillSquare(ctx, cell, Math.floor(c.x), Math.floor(c.y))
      const frameSquare = (i: number, reach: number, color: string) => {
        ctx.strokeStyle = color
        ctx.lineWidth = Math.max(2, cell * 0.25)
        ctx.strokeRect(((i % size) - reach) * cell, (Math.floor(i / size) - reach) * cell, cell * (1 + reach * 2), cell * (1 + reach * 2))
      }
      frameSquare(sim.top, 1.5, '#fff')
      frameSquare(sim.square(sim.best), 0.6, accent)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const shuffle = () => change({ seed: randomSeed() })
  const status = sim.foundTop
    ? `Found the top in ${sim.generation} generations.`
    : sim.finished ? `Stopped after ${sim.generation} generations without finding the top.` : 'The white frame marks the top. The salmon frame is the best so far.'

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} label="Map of scores, darker is better, with candidates in salmon" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New map" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Generation">{sim.generation}</Stat>
              <Stat label="Best">{score(sim.best.score)}</Stat>
              <Stat label="Average">{score(sim.average)}</Stat>
            </dl>
            <p className="hint" role="status">{status}</p>
            <div className="pair">
              <Slider label="Speed" min={1} max={30} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <div className="pair">
              <Slider label="Population" min={2} max={100} value={settings.population} onChange={(population) => change({ population })} />
              <Slider label="Rivals" min={1} max={10} value={settings.rivals} onChange={(rivals) => change({ rivals })} />
              <Slider label="Mutation" min={0} max={100} value={settings.mutation} onChange={(mutation) => change({ mutation })} format={(v) => `${v}%`} />
              <Slider label="Jump" min={1} max={20} value={settings.jump} onChange={(jump) => change({ jump })} />
            </div>
            <p className="hint">Rivals compete to be each parent. Jump is how far a mutation moves, in squares.</p>
          </div>
          <div className="group">
            <Slider label="Hills" min={1} max={15} value={settings.hills} onChange={(hills) => change({ hills })} />
            <Segmented label="Start" value={settings.start} onChange={(start) => change({ start })} options={[{ value: 'spread', label: 'Spread out' }, { value: 'corner', label: 'In a corner' }]} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
