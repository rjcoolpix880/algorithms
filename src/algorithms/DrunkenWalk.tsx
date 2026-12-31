import { useCallback, useRef, useState } from 'react'
import { DrunkenWalk, setChance, type Direction, type EdgeRule, type StartRule, type WalkConfig } from '../lib/drunkenWalk.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { fillSquare, PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'drunken-walk',
  name: 'Drunken walk',
  summary: 'A walker stumbles around at random and carves out every square it lands on.',
  steps: [
    { title: 'Start in a solid block', text: 'Every square begins black. The walker stands on one of them and opens it up.' },
    { title: 'Turn, or keep going', text: 'Turn chance decides whether the walker picks a new direction or carries on the way it was heading.' },
    { title: 'Take one step', text: 'A new direction comes from the four direction chances. The walker moves one square and carves it white.' },
    { title: 'Stop when enough is open', text: 'Steps repeat until the target is reached. With one walker, everything it carves is connected.' },
  ],
  tryThis: [
    { title: 'Lower the turn chance', text: 'This one slider takes the result from a blob, to winding paths, to a street grid.' },
    { title: 'Compare the step counts', text: 'At 100% turn chance, most steps are wasted on squares that are already open. Around 10% to 25% takes less than half as many steps.' },
    { title: 'Add more walkers', text: 'Several walkers with a low turn chance make more branches and crossings than one walker alone.' },
  ],
  wikipedia: { title: 'Random walk', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Random_walk' },
  links: [
    { title: 'How drunk should your dungeon generator be?', source: "Rogue's Den, video", url: 'https://youtu.be/WWkh7RK-EF4' },
    { title: 'Random walk cave generation', source: 'RogueBasin', url: 'https://www.roguebasin.com/index.php/Random_Walk_Cave_Generation' },
  ],
}

const DEFAULT_SIZE = 50
const even = { up: 25, down: 25, left: 25, right: 25 }
const one = { walkers: 1, start: 'center', edge: 'stop' } as const
const presets: Preset<WalkConfig>[] = [
  { value: 'classic', label: 'Classic', settings: { ...one, chances: even, turnChance: 100, target: 40 } },
  { value: 'winding', label: 'Winding paths', settings: { ...one, chances: even, turnChance: 20, target: 40 } },
  { value: 'streets', label: 'Street grid', settings: { ...one, chances: even, turnChance: 3, target: 40 } },
  { value: 'crowd', label: 'Crowd', settings: { chances: even, turnChance: 5, walkers: 12, start: 'center', edge: 'stop', target: 40 } },
  { value: 'rain', label: 'Rain', settings: { chances: { up: 0, down: 80, left: 10, right: 10 }, turnChance: 60, walkers: 20, start: 'random', edge: 'wrap', target: 40 } },
]

/** 0 for a square stepped on once, up to 1 for the most visited square. */
const visitAmount = (visits: number, most: number) => (most > 1 ? Math.log(visits) / Math.log(most) : 0)

// The speed slider is logarithmic: 2 up to 20,000 steps a second.
const speedFrom = (slider: number) => Math.round(2 * 10 ** (slider / 25))
const count = (n: number) => n.toLocaleString('en-US')
const percent = (v: number) => `${v}%`

export function DrunkenWalkPage() {
  const { settings, change, presetField } = usePreset<WalkConfig>(
    { size: DEFAULT_SIZE, chances: even, turnChance: 100, target: 40, seed: 1, ...one }, presets,
  )
  const [speed, setSpeed] = useState(50)
  const [showVisits, setShowVisits] = useState(false)
  const playback = useSimulation(() => new DrunkenWalk(settings), [settings], speedFrom(speed))
  const { sim: walk, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { visits, walkers } = walk
      let most = 1
      if (showVisits) for (const v of visits) if (v > most) most = v
      painter.pixels((i) => (visits[i] === 0 ? 0x000000 : showVisits ? painter.tint(visitAmount(visits[i], most)) : 0xffffff))
      const { ctx, cell, accent } = painter
      ctx.fillStyle = accent
      for (const { x, y } of walkers) fillSquare(ctx, cell, x, y)
    },
    // `frame` repaints after the walk moves in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [walk, frame, showVisits],
  )

  // The last two directions set by hand stay put, so any mix can be dialed in one slider at a time.
  const recent = useRef({ chances: settings.chances, order: [] as Direction[] })
  const setDirection = (direction: Direction, value: number) => {
    const held = recent.current.chances === settings.chances ? recent.current.order.filter((d) => d !== direction).slice(0, 2) : []
    const chances = setChance(settings.chances, direction, value, held)
    recent.current = { chances, order: [direction, ...held] }
    change({ chances })
  }
  const shuffle = () => change({ seed: randomSeed() })
  const wasted = walk.steps ? Math.round((walk.wasted / walk.steps) * 100) : 0
  const chanceSlider = (direction: Direction, label: string) => (
    <Slider
      label={label} icon={direction} min={0} max={100} value={settings.chances[direction]} format={percent}
      onChange={(value) => setDirection(direction, value)}
    />
  )

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={walk.config.size} paint={paint} label="Black grid with the walked path carved out in white" />}
      transport={<PlaybackBar playback={playback} stepBy={walk.walkers.length} shuffleLabel="New walk" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Steps">{count(walk.steps)}</Stat>
              <Stat label="Open">{walk.openPercent.toFixed(1)}%</Stat>
              <Stat label="Wasted">{wasted}%</Stat>
            </dl>
            {walk.finished && !walk.reachedTarget && <p className="hint" role="status">Gave up after {count(walk.steps)} steps. These settings may never reach the target.</p>}
            <div className="pair">
              <Slider label="Speed" min={0} max={100} value={speed} onChange={setSpeed} format={(v) => `${count(speedFrom(v))}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Turn chance" min={1} max={100} value={settings.turnChance} onChange={(turnChance) => change({ turnChance })} format={percent} hint="How often it turns instead of going straight." />
          </div>
          <div className="group">
            <div className="pair">
              {chanceSlider('up', 'Up')}
              {chanceSlider('down', 'Down')}
              {chanceSlider('left', 'Left')}
              {chanceSlider('right', 'Right')}
            </div>
            <p className="hint">Adds up to 100%. The last two you set stay put.</p>
          </div>
          <div className="group">
            <div className="pair">
              <Slider label="Walkers" min={1} max={20} value={settings.walkers} onChange={(walkers) => change({ walkers })} />
              <Slider label="Stop at" min={5} max={90} step={5} value={settings.target} onChange={(target) => change({ target })} format={percent} />
            </div>
            <div className="pair">
              <Select<StartRule> label="Start" value={settings.start} onChange={(start) => change({ start })} options={[{ value: 'center', label: 'Center' }, { value: 'random', label: 'Random' }]} />
              <Select<EdgeRule> label="At the edge" value={settings.edge} onChange={(edge) => change({ edge })} options={[{ value: 'stop', label: 'Stop' }, { value: 'bounce', label: 'Bounce' }, { value: 'wrap', label: 'Wrap' }]} />
            </div>
            <Toggle label="Show repeat visits" checked={showVisits} onChange={setShowVisits} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
