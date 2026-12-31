import { useCallback, useDeferredValue, useMemo, useState, type KeyboardEvent, type CSSProperties, type PointerEvent } from 'react'
import { crowdingMap, dotsAfter, measureSpacing, runBlueNoise, type BlueNoiseConfig, type BlueNoiseRun } from '../lib/blueNoise.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { Button, GridSizeSlider, SeedField, Segmented, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { useFrame } from '../ui/hooks.ts'
import { drawArrow } from '../ui/arrow.ts'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'blue-noise',
  name: 'Blue noise',
  summary: 'Random dots clump together. Blue noise keeps them random but spreads them out evenly.',
  steps: [
    { title: 'Scatter dots at random', text: 'Every square has the same chance of getting a dot. Some dots land in clumps, and some areas stay empty.' },
    { title: 'Find the most crowded dot', text: 'Each dot adds a soft blur of crowding around itself. The dot sitting in the most crowding is the worst placed.' },
    { title: 'Move it to the emptiest spot', text: 'That dot is picked up and placed in the square with the least crowding. The total number of dots never changes.' },
    { title: 'Repeat until nothing improves', text: 'When the emptiest spot is the one a dot just left, the dots have settled. This method is called void and cluster.' },
  ],
  tryThis: [
    { title: 'Drag the wipe', text: 'Both sides have exactly the same number of dots. Only the spacing is different.' },
    { title: 'Watch it slowly', text: 'Switch to Watch, keep crowding on. Dots leave the most colored areas and land in the white ones.' },
    { title: 'Push reach too far', text: 'With a long reach, dots stop noticing their closest neighbors, and small clumps come back.' },
  ],
  wikipedia: { title: 'Blue noise', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Colors_of_noise#Blue_noise' },
  links: [
    { title: 'Generate blue noise, step by step', source: 'Laszlo Korte', url: 'https://static.laszlokorte.de/blue-noise/' },
    { title: 'Generating blue noise textures with void and cluster', source: 'demofox.org', url: 'https://blog.demofox.org/2019/06/25/generating-blue-noise-textures-with-void-and-cluster/' },
    { title: 'Visualizing algorithms', source: 'Mike Bostock', url: 'https://bost.ocks.org/mike/algorithms/' },
  ],
}

const DEFAULT_SIZE = 50
const presets: Preset<BlueNoiseConfig>[] = [
  { value: 'classic', label: 'Classic', settings: { density: 10, reach: 1.5 } },
  { value: 'sparse', label: 'Sparse', settings: { density: 2, reach: 3 } },
  { value: 'dense', label: 'Dense', settings: { density: 25, reach: 1 } },
  { value: 'far', label: 'Reach too far', settings: { density: 10, reach: 6 } },
]

const INK = 0x171717
const PAPER = 0xffffff

// Each move plays out over one unit of progress: the arrow shoots across, the new
// dot pops in, then both hold until the next move. Times are in seconds.
const SHOOT = 0.22
const POP = 0.18
/** How far into a move to rest when paused, so its arrow stays visible. */
const HELD = 0.999

/** Splits progress such as 12.4 into which move is playing and how far along it is. */
function readProgress(position: number, total: number, perSecond: number) {
  const index = Math.min(Math.floor(position), total)
  const along = position - index
  const active = index < total && along > 0
  // At high speeds the arrow still gets at most half of its move to fly.
  const shoot = Math.min(0.5, SHOOT * perSecond)
  const pop = Math.min(0.4, POP * perSecond)
  const flight = active ? Math.min(1, along / shoot) : 0
  return {
    index,
    active,
    flight,
    landed: active && flight === 1,
    pop: active ? Math.min(1, Math.max(0, (along - shoot) / pop)) : 0,
  }
}

function drawMove(painter: Painter, run: BlueNoiseRun, index: number, flight: number, pop: number) {
  const { ctx, cell, accent } = painter
  const { size, moves } = run
  const from = moves[index * 2]
  const to = moves[index * 2 + 1]
  const middle = (i: number) => [((i % size) + 0.5) * cell, (Math.floor(i / size) + 0.5) * cell] as const
  const [fx, fy] = middle(from)
  const [tx, ty] = middle(to)
  const distance = Math.hypot(tx - fx, ty - fy)
  const ux = (tx - fx) / distance
  const uy = (ty - fy) / distance

  // Run between the two squares rather than over them, when there's room.
  const inset = Math.min(cell, distance / 4)
  const eased = 1 - (1 - flight) ** 3
  const length = (distance - inset * 2) * eased
  const x = fx + ux * inset
  const y = fy + uy * inset
  drawArrow(ctx, x, y, x + ux * length, y + uy * length, accent, Math.max(cell * 0.9, 10))

  // The square left behind: an empty outline.
  ctx.lineWidth = Math.max(2, Math.min(cell * 0.28, 5))
  ctx.strokeStyle = accent
  ctx.fillStyle = '#fff'
  ctx.fillRect(fx - cell / 2, fy - cell / 2, cell, cell)
  ctx.strokeRect(fx - cell / 2, fy - cell / 2, cell, cell)

  // The new dot lands oversized, then snaps down to fit its square.
  if (flight === 1) {
    const half = (cell / 2) * (1 + 1.6 * (1 - pop) ** 2)
    ctx.fillStyle = accent
    ctx.strokeStyle = '#171717'
    ctx.fillRect(tx - half, ty - half, half * 2, half * 2)
    ctx.strokeRect(tx - half, ty - half, half * 2, half * 2)
  }
}

function WipeHandle({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const set = (v: number) => onChange(Math.min(100, Math.max(0, v)))
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    set(((e.clientX - box.left) / box.width) * 100)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const next = { ArrowLeft: value - 2, ArrowDown: value - 2, ArrowRight: value + 2, ArrowUp: value + 2, Home: 0, End: 100 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    set(next)
  }
  return (
    <div
      className="wipe" role="slider" tabIndex={0} aria-label="Wipe between random and blue noise"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} onKeyDown={onKeyDown}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e) }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e) }}
    >
      <i style={{ left: `${value}%` }} />
    </div>
  )
}

const percent = (v: number) => `${v}%`
const squares = (v: number) => `${v.toFixed(1)} squares`

export function BlueNoisePage() {
  const { settings, change, presetField } = usePreset<BlueNoiseConfig>({ size: DEFAULT_SIZE, density: 10, reach: 1.5, seed: 1 }, presets)
  const [view, setView] = useState<'compare' | 'watch'>('compare')
  const [wipe, setWipe] = useState(50)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [showCrowding, setShowCrowding] = useState(true)

  // Deferred, so sliders stay smooth while a new pattern is worked out.
  const config = useDeferredValue(settings)
  const run = useMemo(() => runBlueNoise(config), [config])
  const total = run.moves.length / 2
  const [progress, setProgress] = useState({ run, position: 0 })
  const [stepping, setStepping] = useState(false)
  const position = progress.run === run ? progress.position : 0
  const perSecond = stepping ? 1 : speed
  const { index, active, flight, landed, pop } = readProgress(position, total, perSecond)
  const made = landed ? index + 1 : index
  const goTo = (next: number) => setProgress({ run, position: next })
  /** Jumps to just after a move, with its arrow still showing. */
  const showMove = (count: number) => goTo(count > 0 ? count - 1 + HELD : 0)

  useFrame(view === 'watch' && (playing || stepping), (seconds) => {
    const next = position + seconds * perSecond
    if (stepping && next >= index + HELD) {
      goTo(index + HELD)
      setStepping(false)
    } else {
      goTo(Math.min(total, next))
      if (next >= total) setPlaying(false)
    }
  })
  const nextMove = () => {
    setPlaying(false)
    setStepping(true)
    // Paused mid-flight: finish that move rather than skipping past it.
    goTo(landed ? index + 1 : position)
  }

  const stats = useMemo(() => ({ before: measureSpacing(run.start, run.size), after: measureSpacing(run.end, run.size) }), [run])
  const dots = useMemo(() => {
    if (view !== 'watch') return run.end
    const now = dotsAfter(run, index)
    if (active) now[run.moves[index * 2]] = 0
    if (landed) now[run.moves[index * 2 + 1]] = 1
    return now
  }, [run, index, active, landed, view])
  const crowding = useMemo(
    () => (view === 'watch' && showCrowding ? crowdingMap(dots, run.size, config.reach) : null),
    [dots, view, showCrowding, run, config.reach],
  )

  const paint = useCallback(
    (painter: Painter) => {
      if (view === 'watch') {
        painter.pixels((i) => (dots[i] ? INK : crowding ? painter.tint(crowding[i] * 0.8) : PAPER))
        if (active) drawMove(painter, run, index, flight, pop)
        return
      }
      const { ctx, cell, pixels } = painter
      const side = run.size * cell
      const split = (side * wipe) / 100
      pixels((i) => (run.end[i] ? INK : PAPER))
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, split, side)
      ctx.clip()
      pixels((i) => (run.start[i] ? INK : PAPER))
      ctx.restore()
    },
    [view, dots, crowding, run, index, active, flight, pop, wipe],
  )

  const togglePlay = () => {
    if (!playing && made >= total) goTo(0)
    setStepping(false)
    setPlaying(!playing)
  }

  return (
    <AlgorithmPage
      info={info}
      stage={
        <PixelCanvas size={run.size} paint={paint} label={view === 'compare' ? 'Random dots on the left, blue noise on the right' : `Dots after ${made} of ${total} moves`}>
          {view === 'compare' && <WipeHandle value={wipe} onChange={setWipe} />}
        </PixelCanvas>
      }
      transport={
        view === 'compare' ? (
          <>
            <div className="caption"><strong>Random</strong><span>Clumps and empty areas</span></div>
            <div className="caption"><strong>Blue noise</strong><span>Same dots, evenly spread</span></div>
          </>
        ) : (
          <>
            <Button primary icon={playing ? 'pause' : 'play'} onClick={togglePlay}>{playing ? 'Pause' : 'Play'}</Button>
            <Button icon="step" aria-label="Next move" title="Next move" disabled={made >= total} onClick={nextMove} />
            <input
              type="range" className="slider scrub" aria-label="Move" min={0} max={total} value={made}
              style={{ '--fill': `${total ? (made / total) * 100 : 0}%` } as CSSProperties}
              onChange={(e) => { setPlaying(false); setStepping(false); showMove(Number(e.target.value)) }}
            />
            <span className="count">{made} / {total} moves</span>
          </>
        )
      }
      controls={
        <>
          <div className="group">
            <Segmented
              label="View" value={view}
              options={[{ value: 'compare', label: 'Compare' }, { value: 'watch', label: 'Watch' }]}
              onChange={(v) => { setView(v); setPlaying(v === 'watch' && made < total) }}
            />
            {view === 'watch' && (
              <>
                <Slider label="Speed" min={1} max={60} value={speed} onChange={setSpeed} format={(v) => `${v} per second`} />
                <Toggle label="Show crowding" checked={showCrowding} onChange={setShowCrowding} />
              </>
            )}
          </div>
          <div className="group">
            <Select {...presetField} />
            <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            <Slider label="Density" min={1} max={40} value={settings.density} onChange={(density) => change({ density })} format={percent} hint="How many squares hold a dot." />
            <Slider label="Reach" min={0.5} max={8} step={0.1} value={settings.reach} onChange={(reach) => change({ reach })} format={squares} hint="How far each dot pushes others away." />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={() => change({ seed: randomSeed() })} />
          </div>
          <div className="group">
            <table className="compare">
              <thead><tr><td /><th scope="col">Random</th><th scope="col">Blue noise</th></tr></thead>
              <tbody>
                <tr><th scope="row">Dots side by side</th><td>{Math.round(stats.before.touching)}%</td><td>{Math.round(stats.after.touching)}%</td></tr>
                <tr><th scope="row">Widest gap</th><td>{stats.before.biggestGap.toFixed(1)}</td><td>{stats.after.biggestGap.toFixed(1)}</td></tr>
              </tbody>
            </table>
            <dl className="stats"><Stat label="Total dots">{Math.round((run.size ** 2 * config.density) / 100).toLocaleString('en-US')}</Stat></dl>
          </div>
        </>
      }
    />
  )
}
