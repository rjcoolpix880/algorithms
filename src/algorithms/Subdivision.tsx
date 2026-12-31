import { useCallback, useState } from 'react'
import { Subdivision, type SubdivisionConfig } from '../lib/subdivision.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Segmented, Select, Slider, Stat, Toggle } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'subdivision',
  name: 'Subdivision',
  summary: 'Cut a square in two, then cut the pieces, and keep going until there are enough.',
  steps: [
    { title: 'Start with one piece', text: 'The whole grid begins as a single empty rectangle.' },
    { title: 'Pick a piece to cut', text: 'Usually it’s the largest one, which keeps sizes similar. Picking at random gives more variety.' },
    { title: 'Cut it in two', text: 'The cut runs across the longer side, so pieces don’t turn into thin slivers. The new wall is shown in salmon.' },
    { title: 'Stop at the limit', text: 'Cutting ends when there are enough pieces, or when every piece is too small to cut again.' },
  ],
  tryThis: [
    { title: 'Go from tidy to loose', text: 'At 0, uneven cuts every piece down the middle. Raise it and the grid relaxes into a mix of sizes.' },
    { title: 'Pick pieces at random', text: 'Switch next cut to Random. Some areas get chopped up finely while others stay wide open.' },
    { title: 'Allow slivers', text: 'Switch direction to Either way and long, narrow pieces start to appear.' },
  ],
  wikipedia: { title: 'Binary space partitioning', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Binary_space_partitioning' },
  links: [{ title: 'Making rooms by cutting up space', source: 'RogueBasin', url: 'https://www.roguebasin.com/index.php/Basic_BSP_Dungeon_generation' }],
}

const presets: Preset<SubdivisionConfig>[] = [
  { value: 'loose', label: 'Loose', settings: { pieces: 24, smallest: 3, uneven: 60, order: 'largest', cut: 'longest' } },
  { value: 'tidy', label: 'Tidy', settings: { pieces: 32, smallest: 3, uneven: 0, order: 'largest', cut: 'longest' } },
  { value: 'mixed', label: 'Mixed sizes', settings: { pieces: 24, smallest: 3, uneven: 40, order: 'random', cut: 'longest' } },
  { value: 'slivers', label: 'Slivers', settings: { pieces: 30, smallest: 2, uneven: 80, order: 'largest', cut: 'random' } },
]

export function SubdivisionPage() {
  const { settings, change, presetField } = usePreset<SubdivisionConfig>({ size: 50, pieces: 24, smallest: 3, uneven: 60, order: 'largest', cut: 'longest', seed: 1 }, presets)
  const [speed, setSpeed] = useState(4)
  const [shade, setShade] = useState(false)
  const playback = useSimulation(() => new Subdivision(settings), [settings], speed)
  const { sim, frame } = playback
  const areas = sim.pieces.map((p) => p.w * p.h)
  const [smallest, largest] = [Math.min(...areas), Math.max(...areas)]

  const paint = useCallback(
    (painter: Painter) => {
      const { size } = sim.config
      const map = sim.areas()
      const { latest } = sim
      const isLatest = (i: number) => {
        const [x, y] = [i % size, Math.floor(i / size)]
        return latest && !sim.finished && x >= latest.x && x < latest.x + latest.w && y >= latest.y && y < latest.y + latest.h
      }
      const wall = painter.tint(1)
      painter.pixels((i) => (map[i] === 0 ? (isLatest(i) ? wall : 0x000000) : shade ? painter.tint((map[i] / largest) * 0.85) : 0xffffff))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame, shade, largest],
  )
  const shuffle = () => change({ seed: randomSeed() })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} label={`A square cut into ${sim.pieces.length} rectangles by black walls`} />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New cuts" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Pieces">{sim.pieces.length}</Stat>
              <Stat label="Smallest">{smallest}</Stat>
              <Stat label="Largest">{largest}</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={1} max={60} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Slider label="Pieces" min={2} max={120} value={settings.pieces} onChange={(pieces) => change({ pieces })} />
            <Slider label="Uneven" min={0} max={100} value={settings.uneven} onChange={(uneven) => change({ uneven })} hint="How far a cut can drift from the middle." />
            <Slider label="Shortest side" min={1} max={10} value={settings.smallest} onChange={(smallest) => change({ smallest })} />
          </div>
          <div className="group">
            <Segmented label="Next cut" value={settings.order} onChange={(order) => change({ order })} options={[{ value: 'largest', label: 'Largest piece' }, { value: 'random', label: 'Random' }]} />
            <Segmented label="Direction" value={settings.cut} onChange={(cut) => change({ cut })} options={[{ value: 'longest', label: 'Across longer side' }, { value: 'random', label: 'Either way' }]} />
            <Toggle label="Shade by size" checked={shade} onChange={setShade} />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
