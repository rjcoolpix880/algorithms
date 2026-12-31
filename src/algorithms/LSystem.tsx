import { useCallback, useState } from 'react'
import { eachOnLine } from '../lib/grid.ts'
import { LSystem, type LSystemConfig, type Rule } from '../lib/lSystem.ts'
import { randomSeed } from '../lib/random.ts'
import { AlgorithmPage, type AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { GridSizeSlider, SeedField, Select, Slider, Stat, TextInput } from '../ui/controls.tsx'
import { fillSquare, PixelCanvas, type Painter } from '../ui/PixelCanvas.tsx'
import { PlaybackBar, useSimulation } from '../ui/playback.tsx'
import { usePreset, type Preset } from '../ui/usePreset.ts'

export const info: AlgorithmInfo = {
  slug: 'l-system',
  name: 'L-system',
  summary: 'Rewrite a short bit of text over and over, then follow it as drawing instructions. Edit the rules to invent your own.',
  steps: [
    { title: 'Start with a letter', text: 'The starting text is tiny, often a single letter.' },
    { title: 'Rewrite every letter', text: 'Each letter that has a rule is swapped for something longer, all at the same time. That’s one round.' },
    { title: 'Repeat', text: 'Every round rewrites the result of the last one, so the text grows very fast and starts to echo itself.' },
    { title: 'Draw it', text: 'Read the text as instructions. F and G draw forward, + and − turn right and left, and brackets save a spot and jump back to it.' },
  ],
  tryThis: [
    { title: 'Add rounds one at a time', text: 'Set rounds to 1 and work up. Each shape is built from copies of the one before.' },
    { title: 'Bend the angle', text: 'The text stays the same, but a few degrees can turn a tidy plant into a curl or a tangle.' },
    { title: 'Loosen it up', text: 'Add some wobble to a plant. Tiny random turns make it look grown rather than drawn.' },
  ],
  wikipedia: { title: 'L-system', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/L-system' },
  links: [
    { title: 'Papers and the book that started it', source: 'Algorithmic Botany', url: 'https://algorithmicbotany.org/papers/' },
    { title: 'Fractals', source: 'The Nature of Code', url: 'https://natureofcode.com/fractals/' },
  ],
}

/** There are always two rules, so either one can be filled in by hand. */
const none: Rule = { symbol: '', becomes: '' }
const presets: Preset<LSystemConfig>[] = [
  { value: 'fern', label: 'Fern', settings: { start: 'X', rules: [{ symbol: 'X', becomes: 'F+[[X]-X]-F[-FX]+X' }, { symbol: 'F', becomes: 'FF' }], rounds: 5, angle: 25 } },
  { value: 'bush', label: 'Bush', settings: { start: 'F', rules: [{ symbol: 'F', becomes: 'FF+[+F-F-F]-[-F+F+F]' }, none], rounds: 3, angle: 22 } },
  { value: 'dragon', label: 'Dragon curve', settings: { start: 'F', rules: [{ symbol: 'F', becomes: 'F+G' }, { symbol: 'G', becomes: 'F-G' }], rounds: 10, angle: 90 } },
  { value: 'hilbert', label: 'Space-filling line', settings: { start: 'A', rules: [{ symbol: 'A', becomes: '+BF-AFA-FB+' }, { symbol: 'B', becomes: '-AF+BFB+FA-' }], rounds: 4, angle: 90 } },
  { value: 'snowflake', label: 'Snowflake', settings: { start: 'F++F++F', rules: [{ symbol: 'F', becomes: 'F-F++F-F' }, none], rounds: 3, angle: 60 } },
  { value: 'triangle', label: 'Triangles', settings: { start: 'F', rules: [{ symbol: 'F', becomes: 'G-F-G' }, { symbol: 'G', becomes: 'F+G+F' }], rounds: 4, angle: 60 } },
]
const speedFrom = (slider: number) => Math.round(5 * 10 ** (slider / 30))
const count = (n: number) => n.toLocaleString('en-US')

const onlySymbols = (text: string) => text.toUpperCase().replace(/[^A-Z+\-[\]]/g, '')

export function LSystemPage() {
  const { settings, change, presetField } = usePreset<LSystemConfig>(
    { size: 100, start: 'X', rules: presets[0].settings.rules!, rounds: 5, angle: 25, wobble: 0, seed: 1 }, presets,
  )
  const [speed, setSpeed] = useState(60)
  const playback = useSimulation(() => new LSystem(settings), [settings], speedFrom(speed))
  const { sim, frame } = playback

  const paint = useCallback(
    (painter: Painter) => {
      painter.pixels((i) => (sim.drawn[i] ? 0x171717 : 0xffffff))
      if (sim.done === 0 || sim.finished) return
      const { ctx, cell, accent } = painter
      ctx.fillStyle = accent
      // The last few lines stay lit, so the pen is easy to follow.
      for (const { x0, y0, x1, y1 } of sim.lines.slice(Math.max(0, sim.done - 4), sim.done)) eachOnLine(x0, y0, x1, y1, (x, y) => fillSquare(ctx, cell, x, y))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sim, frame],
  )
  const shuffle = () => change({ seed: randomSeed(), wobble: settings.wobble || 25 })

  return (
    <AlgorithmPage
      info={info}
      stage={<PixelCanvas size={sim.config.size} paint={paint} label="Line drawing made by following the rewritten text" />}
      transport={<PlaybackBar playback={playback} shuffleLabel="New wobble" onShuffle={shuffle} />}
      controls={
        <>
          <div className="group">
            <dl className="stats across">
              <Stat label="Letters">{count(sim.text.length)}</Stat>
              <Stat label="Lines drawn">{count(sim.done)}</Stat>
            </dl>
            <div className="pair">
              <Slider label="Speed" min={0} max={100} value={speed} onChange={setSpeed} format={(v) => `${count(speedFrom(v))}/s`} />
              <GridSizeSlider value={settings.size} onChange={(size) => change({ size })} />
            </div>
          </div>
          <div className="group">
            <Select {...presetField} />
            <fieldset className="field">
              <legend>Rules</legend>
              <div className="rule">
                <span>Start</span><span>→</span>
                <TextInput aria-label="Starting text" maxLength={60} value={settings.start} onChange={(start) => change({ start: onlySymbols(start) })} />
              </div>
              {settings.rules.map((rule, n) => {
                const edit = (part: Partial<Rule>) => change({ rules: settings.rules.map((r, i) => (i === n ? { ...r, ...part } : r)) })
                return (
                  <div className="rule" key={n}>
                    <TextInput aria-label={`Rule ${n + 1} letter`} maxLength={1} value={rule.symbol} onChange={(symbol) => edit({ symbol: symbol.toUpperCase().replace(/[^A-Z]/g, '') })} />
                    <span>→</span>
                    <TextInput aria-label={`Rule ${n + 1} becomes`} maxLength={60} value={rule.becomes} onChange={(becomes) => edit({ becomes: onlySymbols(becomes) })} />
                  </div>
                )
              })}
            </fieldset>
            <Slider label="Rounds" min={0} max={12} value={settings.rounds} onChange={(rounds) => change({ rounds })} />
            {sim.rounds < settings.rounds && <p className="hint" role="status">Stopped at round {sim.rounds}. The text gets too long after that.</p>}
            <Slider label="Angle" min={5} max={120} value={settings.angle} onChange={(angle) => change({ angle })} format={(v) => `${v}°`} />
          </div>
          <div className="group">
            <Slider label="Wobble" min={0} max={100} value={settings.wobble} onChange={(wobble) => change({ wobble })} format={(v) => `${v}%`} hint="How much each turn varies at random." />
            <SeedField value={settings.seed} onChange={(seed) => change({ seed })} onRandom={shuffle} />
          </div>
        </>
      }
    />
  )
}
