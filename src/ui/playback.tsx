import { useMemo, useState } from 'react'
import type { Simulation } from '../lib/simulation.ts'
import { Button } from './controls.tsx'
import { prefersReducedMotion, useFrame } from './hooks.ts'

/** Longest a single frame may spend catching up, in milliseconds. */
const FRAME_BUDGET = 12
/** A long skip works this long at once, then carries on over the next frames. */
const SKIP_BUDGET = 120

/**
 * Runs a simulation that changes in place. It starts over whenever something in
 * `deps` changes. Include `frame` in a paint callback's deps to redraw each step.
 */
export function useSimulation<S extends Simulation>(create: () => S, deps: unknown[], perSecond: number) {
  const [attempt, setAttempt] = useState(0)
  const [playing, setPlaying] = useState(() => !prefersReducedMotion())
  const [frame, setFrame] = useState(0)
  const [owed] = useState({ steps: 0 })
  const [skipping, setSkipping] = useState<S | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sim = useMemo(create, [...deps, attempt])

  const redraw = () => setFrame((f) => f + 1)
  const advance = (steps: number, budget = Infinity) => {
    const until = performance.now() + budget
    for (let i = 0; i < steps && !sim.finished && performance.now() < until; i++) sim.step()
    redraw()
  }
  useFrame(playing && !sim.finished, (seconds) => {
    owed.steps += seconds * perSecond
    const whole = Math.floor(owed.steps)
    owed.steps -= whole
    if (whole > 0) advance(whole, FRAME_BUDGET)
  })

  const skip = (steps: number) => {
    if (steps !== Infinity) return advance(steps)
    advance(steps, SKIP_BUDGET)
    setSkipping(sim.finished ? null : sim)
  }
  useFrame(skipping === sim, () => skip(Infinity))

  const startOver = (play: boolean) => {
    owed.steps = 0
    setAttempt((a) => a + 1)
    setPlaying(play)
  }
  // Pausing also stops a skip that is still going.
  const setPlayingNow = (play: boolean) => {
    setSkipping(null)
    setPlaying(play)
  }
  const running = (playing || skipping === sim) && !sim.finished
  return { sim, frame, running, setPlaying: setPlayingNow, advance, skip, redraw, startOver }
}

type Props = {
  playback: ReturnType<typeof useSimulation>
  /** Steps taken by the single-step button. */
  stepBy?: number
  /** Steps taken by the skip button. Leave out to run to the end, or 0 to hide it. */
  skipBy?: number
  shuffleLabel: string
  onShuffle: () => void
}

/** The play, step, skip, reset and shuffle buttons under a visual. */
export function PlaybackBar({ playback, stepBy = 1, skipBy = Infinity, shuffleLabel, onShuffle }: Props) {
  const { sim, running, setPlaying, advance, skip, startOver } = playback
  const skipLabel = skipBy === Infinity ? 'Skip to the end' : 'Skip ahead'
  return (
    <>
      <Button primary icon={running ? 'pause' : 'play'} onClick={() => (sim.finished ? startOver(true) : setPlaying(!running))}>
        {running ? 'Pause' : sim.finished ? 'Replay' : 'Play'}
      </Button>
      <Button icon="step" aria-label="One step" title="One step" disabled={sim.finished} onClick={() => { setPlaying(false); advance(stepBy) }} />
      {skipBy > 0 && <Button icon="end" aria-label={skipLabel} title={skipLabel} disabled={sim.finished} onClick={() => skip(skipBy)} />}
      <Button icon="restart" aria-label="Reset" title="Reset" onClick={() => startOver(false)} />
      <Button icon="dice" onClick={() => { onShuffle(); setPlaying(true) }}>{shuffleLabel}</Button>
    </>
  )
}
