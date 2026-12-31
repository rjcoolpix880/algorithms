import { useCallback, useEffect, useMemo, useState } from 'react'
import { PerlinNoise } from '../lib/perlinNoise.ts'
import { Stencil, type StencilConfig } from '../lib/stencil.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { Button, GridSizeSlider, SeedField, Segmented, Select, Slider, Stat, TextInput } from '../ui/controls.tsx'
import { PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'stencil-bridges',
  name: 'Stencil bridges',
  summary: 'Cut out a letter A and its middle falls out. Find every loose piece, then tie it back on. Draw on the sheet to cut your own.',
  steps: [
    { title: 'Find the pieces', text: 'Start at any square of material and spread to everything it touches. That’s one piece. Repeat until every square belongs to one.' },
    { title: 'Spot the loose ones', text: 'The piece that includes the outer edge is the sheet. Everything else, in light salmon, would fall out.' },
    { title: 'Bridge the shortest gap', text: 'Tie on whichever loose piece is closest to something already held. Pieces can hang from other pieces.' },
    { title: 'Share the weight', text: 'Add up everything that hangs from each bridge. If it’s too much, add another bridge, well away from the first.' },
  ],
  tryThis: [
    { title: 'Type your initials', text: 'A, B, D, O, P, Q and R all have middles that fall out. Letters like C and S need no help.' },
    { title: 'Lower the weight limit', text: 'Pick Rings and bring the limit down. Bigger rings carry the smaller ones, so they need the most bridges.' },
    { title: 'Cut your own', text: 'Drag across the sheet to cut. Start on a hole instead, and you’ll fill it back in.' },
  ],
  wikipedia: { title: 'Stencil', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Stencil' },
  links: [{ title: 'Connected-component labeling, or finding the pieces', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Connected-component_labeling' }],
}

type Source = 'letters' | 'rings' | 'islands'
type Config = StencilConfig & { source: Source; text: string; rings: number; spacing: number; amount: number; seed: number }
const presets: Preset<Config>[] = [
  { value: 'letters', label: 'Letters', settings: { source: 'letters', text: 'A8', width: 2, least: 1, limit: 60 } },
  { value: 'rings', label: 'Rings', settings: { source: 'rings', rings: 3, width: 3, least: 2, limit: 150 } },
  { value: 'islands', label: 'Islands', settings: { source: 'islands', spacing: 11, amount: 62, width: 2, least: 1, limit: 60 } },
  { value: 'dangling', label: 'Hanging by a thread', settings: { source: 'rings', rings: 3, width: 1, least: 1, limit: 3000 } },
]
const FONT = '"Geist Variable", sans-serif'

/** Draws text as large as it fits, then reads back which squares it covers. */
function lettersMask(text: string, size: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const fit = (px: number) => {
    ctx.font = `800 ${px}px ${FONT}`
    return ctx.measureText(text)
  }
  const at100 = fit(100)
  const [wide, tall] = [at100.actualBoundingBoxLeft + at100.actualBoundingBoxRight, at100.actualBoundingBoxAscent + at100.actualBoundingBoxDescent]
  const box = fit(100 * Math.min((size * 0.84) / Math.max(1, wide), (size * 0.8) / Math.max(1, tall)))
  ctx.fillText(text, (size - box.actualBoundingBoxRight + box.actualBoundingBoxLeft) / 2, (size + box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
  const { data } = ctx.getImageData(0, 0, size, size)
  return Uint8Array.from({ length: size * size }, (_, i) => (data[i * 4 + 3] > 127 ? 1 : 0))
}
function makeDesign({ source, text, rings, spacing, amount, size, seed }: Config) {
  if (source === 'letters') return lettersMask(text, size)
  if (source === 'islands') {
    const field = new PerlinNoise({ size, spacing, layers: 1, roughness: 50, seed }).field()
    return Uint8Array.from(field, (v) => (v > 1 - amount / 100 ? 1 : 0))
  }
  const middle = (size - 1) / 2
  return Uint8Array.from({ length: size * size }, (_, i) => {
    const ring = Math.floor((Math.hypot((i % size) - middle, Math.floor(i / size) - middle) / size) * (rings * 4 + 1.6) + 0.5)
    return ring % 2 && ring <= rings * 2 ? 1 : 0
  })
}

export function StencilBridgesPage() {
  const { settings, change, presetField } = usePreset<Config>({ size: 75, source: 'letters', text: 'A8', rings: 3, spacing: 11, amount: 62, width: 2, least: 1, limit: 60, crumbs: 6, seed: 1 }, presets)
  const { source, text, size, seed } = settings
  const [speed, setSpeed] = useState(2)
  const [fontReady, setFontReady] = useState(false)
  useEffect(() => {
    let current = true
    document.fonts.load(`800 40px ${FONT}`).then(() => current && setFontReady(true))
    return () => { current = false }
  }, [])

  const base = useMemo(() => makeDesign(settings), [source, text, settings.rings, settings.spacing, settings.amount, size, seed, fontReady]) // eslint-disable-line react-hooks/exhaustive-deps
  // Squares changed by hand. They belong to one design, so a new design drops them.
  const [edits, setEdits] = useState({ base, squares: new Map<number, number>(), value: 1 })
  const drawn = edits.base === base ? edits.squares : null
  const design = useMemo(() => {
    const out = base.slice()
    drawn?.forEach((v, i) => (out[i] = v))
    return out
  }, [base, drawn])
  const playback = useSimulation(() => new Stencil(design, settings), [design, settings], speed)
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      const [strong, soft] = [painter.tint(1), painter.tint(0.45)]
      painter.pixels((i) => (sim.cut[i] ? 0xffffff : sim.bridged[i] ? strong : sim.isLoose(sim.owner[i]) ? soft : 0x000000))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const draw = (x: number, y: number, first: boolean) =>
    setEdits((now) => {
      const squares = new Map(now.base === base ? now.squares : [])
      const at = y * size + x
      const value = first ? ((squares.get(at) ?? base[at]) ? 0 : 1) : now.value
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && y + dy >= 0 && x + dx < size && y + dy < size) squares.set((y + dy) * size + x + dx, value)
      return { base, squares, value }
    })
  const shuffle = () => change({ seed: randomSeed(), source: 'islands' })
  const heaviest = sim.held.length > 1 ? Math.max(...sim.strains()) : 0
  const stuck = sim.finished && heaviest > settings.limit

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={size} paint={paint} onDraw={draw} label="Stencil with loose pieces in light salmon and bridges in salmon" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New islands" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Loose">{sim.looseCount}</Stat>
              <Stat label="Bridges">{sim.bridgeCount}</Stat>
              <Stat label="Heaviest load">{Math.round(heaviest)}</Stat>
            </dl>
            {stuck && <p className="hint" role="status">Over the limit, but there’s no room for another bridge. Try wider ones.</p>}
            <div className="pair">
              <Slider label="Speed" min={1} max={20} value={speed} onChange={setSpeed} format={(v) => `${v}/s`} />
              <GridSizeSlider value={size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <Segmented label="Cut out" value={source} onChange={(source) => change({ source })} options={[{ value: 'letters', label: 'Letters' }, { value: 'rings', label: 'Rings' }, { value: 'islands', label: 'Islands' }]} />
            <div className="pair">
              <div className={source === 'letters' ? 'field' : 'field off'}>
                <label htmlFor="stencil-text">Text</label>
                <TextInput id="stencil-text" maxLength={5} value={text} onChange={(text) => change({ text })} />
              </div>
              <Slider label="Rings" min={1} max={8} value={settings.rings} onChange={(rings) => change({ rings })} off={source !== 'rings'} />
              <Slider label="Spacing" min={4} max={30} value={settings.spacing} onChange={(spacing) => change({ spacing })} off={source !== 'islands'} />
              <Slider label="Cut away" min={20} max={80} value={settings.amount} onChange={(amount) => change({ amount })} format={(v) => `${v}%`} off={source !== 'islands'} />
            </div>
            {source === 'islands' && <SeedField value={seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />}
            {drawn && <Button onClick={() => setEdits({ base, squares: new Map(), value: 1 })}>Clear my drawing</Button>}
          </div>
          <div className="group">
            <div className="pair">
              <Slider label="Bridge width" min={1} max={8} value={settings.width} onChange={(width) => change({ width })} />
              <Slider label="Bridges each" min={1} max={6} value={settings.least} onChange={(least) => change({ least })} format={(v) => `${v}+`} />
            </div>
            <div className="pair">
              <Slider label="Weight limit" min={10} max={3000} step={10} value={settings.limit} onChange={(limit) => change({ limit })} format={(v) => v.toLocaleString('en-US')} />
              <Slider label="Ignore crumbs" min={0} max={60} value={settings.crumbs} onChange={(crumbs) => change({ crumbs })} />
            </div>
            <p className="hint">Weight limit: most squares that can hang from each square of bridge width. Pieces smaller than the crumb setting are ignored.</p>
          </div>
        </>
      }
    />
  )
}
