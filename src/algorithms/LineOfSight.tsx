import { useCallback, useMemo, useRef, useState } from 'react'
import { goodSpot, Sight, SightMap, type SightConfig } from '../lib/lineOfSight.ts'
import { makeMap, mapDefaults, type Layout, type MapConfig } from '../lib/pathfinding.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat } from '../ui/controls.tsx'
import { fillSquare, PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'line-of-sight',
  name: 'Line of sight',
  summary: 'Find everything that can be seen from one spot. Drag the salmon square to look from somewhere else.',
  steps: [
    { title: 'Stand somewhere', text: 'The salmon square is the viewer. Nothing has been seen yet, so everything is gray.' },
    { title: 'Send out a line', text: 'Follow a straight line away from the viewer, one square at a time. Every open square it crosses is visible.' },
    { title: 'Stop at a wall', text: 'The line ends at the first wall it meets. Anything behind that wall stays gray.' },
    { title: 'Sweep around', text: 'Turn slightly and send another line. The Lines setting is how many fit in a full turn. After that, the white area is everything in view.' },
  ],
  tryThis: [
    { title: 'Drag through a doorway', text: 'Watch the view open up and close down as the viewer crosses from one room to the next.' },
    { title: 'Use too few lines', text: 'Turn lines down to about 40. Far away, the gaps between them are wide enough to miss whole squares.' },
    { title: 'Look from everywhere', text: 'Switch to All spots. Each square is shaded by how much can be seen from it, so exposed places turn darkest.' },
  ],
  wikipedia: { title: 'Isovist', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Isovist' },
  links: [{ title: '2D visibility', source: 'Red Blob Games', url: 'https://www.redblobgames.com/articles/visibility/' }],
}

const presets: Preset<MapConfig>[] = [
  { value: 'rooms', label: 'Rooms', settings: { layout: 'rooms', room: 6, door: 2 } },
  { value: 'open', label: 'Big rooms, wide doors', settings: { layout: 'rooms', room: 10, door: 5 } },
  { value: 'columns', label: 'Scattered blocks', settings: { layout: 'scatter', walls: 6 } },
  { value: 'trap', label: 'One big wall', settings: { layout: 'trap', span: 60 } },
]
const layouts: { value: Layout; label: string }[] = [{ value: 'rooms', label: 'Rooms' }, { value: 'scatter', label: 'Scattered' }, { value: 'trap', label: 'One wall' }]

export function LineOfSightPage() {
  const { settings, change, presetField } = usePreset<MapConfig>({ size: 50, layout: 'rooms' as Layout, ...mapDefaults, walls: 6, seed: 1 }, presets)
  const [mode, setMode] = useState<'one' | 'all'>('one')
  const [sight, setSight] = useState<SightConfig>({ rays: 360, view: 360, facing: 0, reach: 100 })
  const [speed, setSpeed] = useState(60)
  const [mapSpeed, setMapSpeed] = useState(600)

  const map = useMemo(() => makeMap(settings), [settings])
  // Remember where the viewer was dragged to, but only on the same map.
  const spot = useRef({ map, at: -1 })
  const create = () => {
    if (mode === 'all') return new SightMap(map, sight.reach)
    if (spot.current.map !== map || spot.current.at < 0) spot.current = { map, at: goodSpot(map) }
    return new Sight(map, spot.current.at, sight)
  }
  const playback = useSimulation<Sight | SightMap>(create, [map, mode, sight], mode === 'one' ? speed : mapSpeed)
  const { sim, frame, redraw } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { walls, size } = sim.map
      if (sim instanceof SightMap) {
        painter.pixels((i) => (walls[i] ? 0x000000 : painter.tint(sim.counts[i] / Math.max(1, sim.most))))
        return
      }
      painter.pixels((i) => (walls[i] ? 0x000000 : sim.seen[i] ? 0xffffff : 0xb8b8b8))
      const { ctx, cell, accent } = painter
      const [x, y] = [sim.spot % size, Math.floor(sim.spot / size)]
      const end = sim.ends.at(-1)
      ctx.strokeStyle = ctx.fillStyle = accent
      if (end && !sim.finished) {
        ctx.lineWidth = Math.max(2, cell * 0.3)
        ctx.beginPath()
        ctx.moveTo((x + 0.5) * cell, (y + 0.5) * cell)
        ctx.lineTo(end.x * cell, end.y * cell)
        ctx.stroke()
      }
      fillSquare(ctx, cell, x, y)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const drag = (x: number, y: number) => {
    if (!(sim instanceof Sight)) return
    sim.moveTo(y * settings.size + x)
    spot.current = { map, at: sim.spot }
    redraw()
  }
  const shuffle = () => change({ seed: randomSeed() })
  const look = (changes: Partial<SightConfig>) => setSight((s) => ({ ...s, ...changes }))
  const open = useMemo(() => map.walls.reduce((sum, w) => sum + (w ? 0 : 1), 0), [map])
  const degrees = (v: number) => `${v}°`

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={map.size} paint={paint} onDraw={mode === 'one' ? drag : undefined} label={mode === 'one' ? 'Visible squares in white, hidden squares in gray, walls in black' : 'Each square shaded by how much can be seen from it'} />}
      transport={<PlaybackBar playback={playback} stepBy={mode === 'one' ? 1 : 25} shuffleLabel="New map" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <Segmented label="Look from" value={mode} onChange={setMode} options={[{ value: 'one', label: 'One spot' }, { value: 'all', label: 'All spots' }]} />
            <dl className="stats across">
              {sim instanceof SightMap ? (
                <>
                  <Stat label="Checked">{Math.round((sim.done / sim.open.length) * 100)}%</Stat>
                  <Stat label="Best view">{sim.most} squares</Stat>
                </>
              ) : (
                <>
                  <Stat label="In view">{sim.count} squares</Stat>
                  <Stat label="Of open area">{Math.round((sim.count / open) * 100)}%</Stat>
                </>
              )}
            </dl>
            <div className="pair">
              {mode === 'one'
                ? <Slider label="Speed" min={10} max={600} step={10} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
                : <Slider label="Speed" min={100} max={5000} step={100} value={mapSpeed} onChange={setMapSpeed} format={(v) => `${v.toLocaleString('en-US')}/s`} />}
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Segmented label="Map" value={settings.layout} onChange={(layout) => change({ layout })} options={layouts} />
            <div className="pair">
              <Slider label="Smallest room" min={3} max={15} value={settings.room} onChange={(room) => change({ room })} off={settings.layout !== 'rooms'} />
              <Slider label="Door width" min={1} max={8} value={settings.door} onChange={(door) => change({ door })} off={settings.layout !== 'rooms'} />
              <Slider label="Blocks" min={0} max={30} value={settings.walls} onChange={(walls) => change({ walls })} format={(v) => `${v}%`} off={settings.layout !== 'scatter'} />
              <Slider label="Wall size" min={10} max={90} step={5} value={settings.span} onChange={(span) => change({ span })} format={(v) => `${v}%`} off={settings.layout !== 'trap'} />
            </div>
            <div className="pair">
              <Slider label="How far" min={5} max={150} step={5} value={sight.reach} onChange={(reach) => look({ reach })} format={(v) => `${v} squares`} />
              {mode === 'one' && <Slider label="Lines" min={8} max={720} step={8} value={sight.rays} onChange={(rays) => look({ rays })} />}
            </div>
            {mode === 'one' && (
              <>
                <div className="pair">
                  <Slider label="View" min={20} max={360} step={10} value={sight.view} onChange={(view) => look({ view })} format={degrees} />
                  <Slider label="Facing" min={0} max={350} step={10} value={sight.facing} onChange={(facing) => look({ facing })} format={degrees} />
                </div>
              </>
            )}
          </div>
          {settings.layout !== 'trap' && (
            <div className="group">
              <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
            </div>
          )}
        </>
      }
    />
  )
}
