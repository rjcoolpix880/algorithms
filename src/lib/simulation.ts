/** Anything the shared playback bar can run. */
export type Simulation = {
  readonly finished: boolean
  /** Moves the algorithm forward by one step. */
  step(): void
}
