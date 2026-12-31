import { useCallback, useMemo, useState } from 'react'
import { randomSeed } from '../lib/random.ts'
import { isPath, TILE, WaveCollapse, type TileType, type Weights } from '../lib/waveCollapse.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'wave-function-collapse',
  name: 'Wave function collapse',
  summary: 'Fill a grid with tiles that always line up with their neighbors, a bit like solving a sudoku.',
  steps: [
    { title: 'Anything is possible', text: 'Every place on the grid starts with all tiles still in play. The salmon blur is all of them on top of each other.' },
    { title: 'Find the most certain place', text: 'Look for the place with the fewest tiles left. When several tie, pick one at random.' },
    { title: 'Choose a tile', text: 'Pick one of the tiles that still fit. Kinds with a higher setting get picked more often.' },
    { title: 'Tell the neighbors', text: 'Tiles next door that no longer line up are ruled out. That can rule out more, rippling outward. Then repeat.' },
  ],
  tryThis: [
    { title: 'Step through it', text: 'Press the single step button and watch the blur around each new tile sharpen as choices are ruled out.' },
    { title: 'Remove a kind of tile', text: 'Set Ends to 0 and paths can no longer just stop, so everything joins up into loops and networks.' },
    { title: 'Make it struggle', text: 'Some mixes run into places where nothing fits. It then clears that area and tries again, which counts as a retry.' },
  ],
  wikipedia: { title: 'Model synthesis, also known as wave function collapse', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Model_synthesis' },
  links: [
    { title: 'The original project', source: 'Maxim Gumin, GitHub', url: 'https://github.com/mxgmn/WaveFunctionCollapse' },
    { title: 'The algorithm explained very clearly', source: 'Robert Heaton', url: 'https://robertheaton.com/2018/12/17/wavefunction-collapse-algorithm/' },
  ],
}

type Settings = { size: number; weights: Weights; sealed: boolean; seed: number }
const presets: Preset<Settings>[] = [
  { value: 'mixed', label: 'Mixed', settings: { weights: { blank: 3, end: 1, straight: 4, corner: 4, tee: 2, cross: 1 } } },
  { value: 'loops', label: 'Closed loops', settings: { weights: { blank: 2, end: 0, straight: 3, corner: 6, tee: 0, cross: 0 } } },
  { value: 'network', label: 'Dense network', settings: { weights: { blank: 0, end: 0, straight: 2, corner: 2, tee: 6, cross: 4 } } },
  { value: 'islands', label: 'Small islands', settings: { weights: { blank: 10, end: 5, straight: 1, corner: 2, tee: 1, cross: 0 } } },
  { value: 'lines', label: 'Long lines', settings: { weights: { blank: 1, end: 0, straight: 10, corner: 1, tee: 0, cross: 2 } } },
]
const kinds: { type: TileType; label: string }[] = [
  { type: 'blank', label: 'Blanks' }, { type: 'end', label: 'Ends' }, { type: 'straight', label: 'Straights' },
  { type: 'corner', label: 'Corners' }, { type: 'tee', label: 'T-shapes' }, { type: 'cross', label: 'Crosses' },
]

/** For each tile and each of its squares: is it part of a path? */
const tilePaths = Array.from({ length: 16 }, (_, tile) =>
  Array.from({ length: TILE * TILE }, (_, i) => (isPath(tile, i % TILE, Math.floor(i / TILE)) ? 1 : 0)),
)

export function WaveCollapsePage() {
  const { settings, change, presetField } = usePreset<Settings>({ size: 50, weights: presets[0].settings.weights!, sealed: true, seed: 1 }, presets)
  const [speed, setSpeed] = useState(10)
  const config = useMemo(
    () => ({ across: settings.size / TILE, weights: settings.weights, sealed: settings.sealed, seed: settings.seed }),
    [settings],
  )
  const playback = useSimulation(() => new WaveCollapse(config), [config], speed)
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const { across } = sim.config
      const size = across * TILE
      painter.pixels((i) => {
        const [x, y] = [i % size, Math.floor(i / size)]
        const place = Math.floor(y / TILE) * across + Math.floor(x / TILE)
        const within = (y % TILE) * TILE + (x % TILE)
        const chosen = sim.chosen[place]
        if (chosen !== -1) return tilePaths[chosen][within] ? 0xffffff : 0x000000
        // Undecided: the average of every tile still possible here.
        let total = 0
        let paths = 0
        for (let tile = 0; tile < 16; tile++) {
          if (!(sim.options[place] & (1 << tile))) continue
          total++
          paths += tilePaths[tile][within]
        }
        return painter.tint(total ? 0.75 - 0.75 * (paths / total) : 1)
      })
      if (sim.latest !== -1 && !sim.finished) {
        const { ctx, cell, accent } = painter
        const side = TILE * cell
        ctx.strokeStyle = accent
        ctx.lineWidth = Math.max(3, cell * 0.4)
        ctx.strokeRect((sim.latest % across) * side, Math.floor(sim.latest / across) * side, side, side)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.across * TILE} paint={paint} label="White paths on black tiles, with undecided places blurred in salmon" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New tiling" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Tiles placed">{sim.settled} / {sim.chosen.length}</Stat>
              <Stat label="Retries">{sim.retries}</Stat>
            </dl>
            {sim.failed && <p className="hint" role="status">These tiles can’t fill the grid. Turn up a few more kinds.</p>}
            <div className="pair">
              <Slider label="Speed" min={1} max={120} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <div className="pair">
              {kinds.map(({ type, label }) => (
                <Slider key={type} label={label} min={0} max={10} value={settings.weights[type]} onChange={(v) => change({ weights: { ...settings.weights, [type]: v } })} />
              ))}
            </div>
            <p className="hint">How often each kind is picked. 0 removes it.</p>
          </div>
          <div className="group">
            <Toggle label="Keep paths inside the grid" checked={settings.sealed} onChange={(sealed) => change({ sealed })} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
