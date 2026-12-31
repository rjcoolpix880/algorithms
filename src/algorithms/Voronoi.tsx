import { useCallback, useRef, useState } from 'react'
import { randomSeed } from '../lib/random.ts'
import { Voronoi, type Metric, type VoronoiConfig } from '../lib/voronoi.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { fillSquare, PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'voronoi',
  name: 'Voronoi',
  summary: 'Scatter some points, then give every square to its nearest point. Drag a point to move it.',
  steps: [
    { title: 'Scatter points', text: 'Each salmon square is a point. Every point is about to claim the area around it.' },
    { title: 'Grow outward', text: 'All regions spread at the same speed. Each square belongs to whichever point reaches it first, which is the nearest one.' },
    { title: 'Stop where they meet', text: 'A border forms wherever two regions touch. Every square on it is about equally far from both points.' },
    { title: 'Relax, if you like', text: 'Move each point to the middle of its region and redraw the borders. Repeat, and the regions even out. This part is called Lloyd’s algorithm.' },
  ],
  tryThis: [
    { title: 'Move a point', text: 'Drag on the grid to pull the nearest point around. Only the regions close to it change.' },
    { title: 'Relax it', text: 'Raise relax rounds and compare the smallest and largest regions as they get closer in size.' },
    { title: 'Change what distance means', text: 'City blocks only counts sideways and up-and-down moves. The points stay put, but the borders bend.' },
  ],
  wikipedia: { title: 'Voronoi diagram', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Voronoi_diagram' },
  links: [
    { title: 'Lloyd’s algorithm', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Lloyd%27s_algorithm' },
    { title: 'Visualizing algorithms', source: 'Mike Bostock', url: 'https://bost.ocks.org/mike/algorithms/' },
  ],
}

const presets: Preset<VoronoiConfig>[] = [
  { value: 'classic', label: 'Classic', settings: { points: 16, rounds: 0, metric: 'straight' } },
  { value: 'relaxed', label: 'Relaxed', settings: { points: 16, rounds: 40, metric: 'straight' } },
  { value: 'blocks', label: 'City blocks', settings: { points: 16, rounds: 0, metric: 'blocks' } },
  { value: 'many', label: 'Many small cells', settings: { points: 50, rounds: 40, metric: 'straight' } },
]

export function VoronoiPage() {
  const { settings, change, presetField } = usePreset<VoronoiConfig>({ size: 50, points: 16, rounds: 0, metric: 'straight', seed: 1 }, presets)
  const [speed, setSpeed] = useState(12)
  const [showDistance, setShowDistance] = useState(false)
  const playback = useSimulation(() => new Voronoi(settings), [settings], speed)
  const { sim, frame, redraw } = playback
  const held = useRef(0)

  const paint = useCallback(
    (painter: Painter) => {
      const { size } = sim.config
      const reached = (i: number) => sim.grown || sim.distance[i] <= sim.radius
      const furthest = showDistance ? sim.distance.reduce((a, b) => Math.max(a, b), 0) : 1
      painter.pixels((i) => {
        if (!reached(i) || sim.isBorder(i)) return 0x000000
        return showDistance ? painter.tint((sim.distance[i] / furthest) * 0.8) : 0xffffff
      })
      const { ctx, cell, accent } = painter
      ctx.fillStyle = accent
      for (const { x, y } of sim.points) fillSquare(ctx, cell, Math.min(size - 1, Math.floor(x)), Math.min(size - 1, Math.floor(y)))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, showDistance],
  )

  const drag = (x: number, y: number, first: boolean) => {
    if (first) held.current = sim.nearestPoint(x, y)
    sim.movePoint(held.current, x, y)
    redraw()
  }
  const shuffle = () => change({ seed: randomSeed() })
  const { smallest, largest } = sim.regionSizes()

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} onDraw={drag} label={`${settings.points} points, each with the region of squares nearest to it`} />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New points" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Smallest">{smallest}</Stat>
              <Stat label="Largest">{largest}</Stat>
              <Stat label="Relaxed">{sim.round}×</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={60} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Points" min={2} max={80} value={settings.points} onChange={(points) => change({ points })} />
            <Slider label="Relax rounds" min={0} max={60} value={settings.rounds} onChange={(rounds) => change({ rounds })} hint="How many times points move to the middle of their region." />
          </div>
          <div className="group">
            <Segmented<Metric>
              label="Distance" value={settings.metric} onChange={(metric) => change({ metric })}
              options={[{ value: 'straight', label: 'Straight' }, { value: 'blocks', label: 'City blocks' }, { value: 'square', label: 'Square' }]}
            />
            <Toggle label="Shade by distance" checked={showDistance} onChange={setShowDistance} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
