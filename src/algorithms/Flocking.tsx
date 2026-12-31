import { useCallback, useState } from 'react'
import { Flock, type FlockConfig } from '../lib/flocking.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { fillSquare, PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'flocking',
  name: 'Flocking',
  summary: 'No bird is in charge. Each one watches its neighbors, and a flock forms. Press on the grid to call them over.',
  steps: [
    { title: 'Look around', text: 'Each bird only notices others within its sight. The salmon ring shows what one bird can see.' },
    { title: 'Keep apart', text: 'If a neighbor is too close, steer away from it.' },
    { title: 'Line up', text: 'Steer to match the direction the neighbors are heading.' },
    { title: 'Stay together', text: 'Steer toward the middle of the group. Add up all three nudges, move, and look around again.' },
  ],
  tryThis: [
    { title: 'Turn off one rule', text: 'Set line up to 0. Birds still gather, but the group mills about instead of going anywhere.' },
    { title: 'Shrink their sight', text: 'With short sight, birds only know their closest neighbors, and the flock breaks into small groups.' },
    { title: 'Call them', text: 'Press and drag around the grid. Birds chase the spot, then settle back into a flock.' },
  ],
  wikipedia: { title: 'Boids', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Boids' },
  links: [
    { title: 'Boids, from the person who invented them', source: 'Craig Reynolds', url: 'https://www.red3d.com/cwr/boids/' },
    { title: 'Autonomous agents', source: 'The Nature of Code', url: 'https://natureofcode.com/autonomous-agents/' },
  ],
}

const presets: Preset<FlockConfig>[] = [
  { value: 'flock', label: 'Flock', settings: { birds: 50, sight: 9, apart: 5, align: 5, together: 4 } },
  { value: 'swarm', label: 'Swarm', settings: { birds: 60, sight: 14, apart: 4, align: 0, together: 8 } },
  { value: 'groups', label: 'Small groups', settings: { birds: 60, sight: 5, apart: 3, align: 5, together: 8 } },
  { value: 'strangers', label: 'Strangers', settings: { birds: 50, sight: 10, apart: 10, align: 0, together: 0 } },
]

export function FlockingPage() {
  const { settings, change, presetField } = usePreset<FlockConfig>({ size: 75, birds: 50, sight: 9, apart: 5, align: 5, together: 4, seed: 1 }, presets)
  const [speed, setSpeed] = useState(40)
  const [showSight, setShowSight] = useState(true)
  const playback = useSimulation(() => new Flock(settings), [settings], speed)
  const { sim, frame, redraw } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { size, sight } = sim.config
      painter.pixels((i) => painter.tint(sim.trail[i] * 0.55))
      const { ctx, cell, accent } = painter
      sim.birds.forEach((bird, n) => {
        const [x, y] = [Math.floor(bird.x), Math.floor(bird.y)]
        ctx.fillStyle = n === 0 && showSight ? accent : '#171717'
        fillSquare(ctx, cell, x, y)
        // A second square points out which way it is heading.
        const heading = Math.round((Math.atan2(bird.vy, bird.vx) / Math.PI) * 4)
        const ahead = [(x + Math.round(Math.cos((heading * Math.PI) / 4)) + size) % size, (y + Math.round(Math.sin((heading * Math.PI) / 4)) + size) % size]
        fillSquare(ctx, cell, ahead[0], ahead[1])
      })
      if (!showSight) return
      const [bird] = sim.birds
      ctx.strokeStyle = accent
      ctx.lineWidth = Math.max(2, cell * 0.3)
      ctx.beginPath()
      ctx.arc(bird.x * cell, bird.y * cell, sight * cell, 0, Math.PI * 2)
      ctx.stroke()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, showSight],
  )
  const call = (x: number, y: number) => {
    sim.callTo(x + 0.5, y + 0.5)
    redraw()
  }
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} onDraw={call} label="Birds moving as a flock, with fading trails" />}
      transport={<PlaybackBar playback={playback} skipBy={300} shuffleLabel="New flock" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Steps">{sim.steps.toLocaleString('en-US')}</Stat>
              <Stat label="Heading the same way">{Math.round(sim.agreement * 100)}%</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={120} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Keep apart" min={0} max={10} value={settings.apart} onChange={(apart) => change({ apart })} />
            <Slider label="Line up" min={0} max={10} value={settings.align} onChange={(align) => change({ align })} />
            <Slider label="Stay together" min={0} max={10} value={settings.together} onChange={(together) => change({ together })} />
          </div>
          <div className="group">
            <div className="pair">
              <Slider label="Birds" min={2} max={200} value={settings.birds} onChange={(birds) => change({ birds })} />
              <Slider label="Sight" min={2} max={30} value={settings.sight} onChange={(sight) => change({ sight })} />
            </div>
            <Toggle label="Follow one bird" checked={showSight} onChange={setShowSight} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
