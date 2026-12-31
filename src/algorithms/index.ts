import type { ComponentType } from 'react'
import type { AlgorithmInfo } from '../ui/AlgorithmPage.tsx'
import { AnnealingPage, info as annealing } from './Annealing.tsx'
import { BlueNoisePage, info as blueNoise } from './BlueNoise.tsx'
import { BranchingPage, info as branching } from './Branching.tsx'
import { CellularAutomataPage, info as cellularAutomata } from './CellularAutomata.tsx'
import { CirclePackingPage, info as circlePacking } from './CirclePacking.tsx'
import { DrunkenWalkPage, info as drunkenWalk } from './DrunkenWalk.tsx'
import { FlockingPage, info as flocking } from './Flocking.tsx'
import { GeneticPage, info as genetic } from './Genetic.tsx'
import { LSystemPage, info as lSystem } from './LSystem.tsx'
import { LineOfSightPage, info as lineOfSight } from './LineOfSight.tsx'
import { PathfindingPage, info as pathfinding } from './Pathfinding.tsx'
import { PerlinNoisePage, info as perlinNoise } from './PerlinNoise.tsx'
import { ReactionDiffusionPage, info as reactionDiffusion } from './ReactionDiffusion.tsx'
import { SlimeMoldPage, info as slimeMold } from './SlimeMold.tsx'
import { SubdivisionPage, info as subdivision } from './Subdivision.tsx'
import { VoronoiPage, info as voronoi } from './Voronoi.tsx'
import { WaveCollapsePage, info as waveCollapse } from './WaveCollapse.tsx'
import { CutoutsPage, info as cutouts } from './Cutouts.tsx'
import { StencilBridgesPage, info as stencilBridges } from './StencilBridges.tsx'
import { MazesPage, info as mazes } from './Mazes.tsx'
import { CrystalPage, info as crystal } from './Crystal.tsx'
import { DifferentialGrowthPage, info as differentialGrowth } from './DifferentialGrowth.tsx'

export type Algorithm = { info: AlgorithmInfo; Page: ComponentType }

/** The menus across the top. Add an algorithm to a group and it gets a link and a page. */
export const groups: { name: string; algorithms: Algorithm[] }[] = [
  {
    name: 'Patterns',
    algorithms: [
      { info: blueNoise, Page: BlueNoisePage },
      { info: perlinNoise, Page: PerlinNoisePage },
      { info: cellularAutomata, Page: CellularAutomataPage },
      { info: reactionDiffusion, Page: ReactionDiffusionPage },
      { info: waveCollapse, Page: WaveCollapsePage },
      { info: cutouts, Page: CutoutsPage },
      { info: stencilBridges, Page: StencilBridgesPage },
    ],
  },
  {
    name: 'Space',
    algorithms: [
      { info: voronoi, Page: VoronoiPage },
      { info: subdivision, Page: SubdivisionPage },
      { info: circlePacking, Page: CirclePackingPage },
      { info: lineOfSight, Page: LineOfSightPage },
      { info: mazes, Page: MazesPage },
    ],
  },
  {
    name: 'Nature',
    algorithms: [
      { info: drunkenWalk, Page: DrunkenWalkPage },
      { info: branching, Page: BranchingPage },
      { info: lSystem, Page: LSystemPage },
      { info: differentialGrowth, Page: DifferentialGrowthPage },
      { info: crystal, Page: CrystalPage },
      { info: slimeMold, Page: SlimeMoldPage },
      { info: flocking, Page: FlockingPage },
    ],
  },
  {
    name: 'Search',
    algorithms: [
      { info: pathfinding, Page: PathfindingPage },
      { info: genetic, Page: GeneticPage },
      { info: annealing, Page: AnnealingPage },
    ],
  },
]

export const algorithms = groups.flatMap((g) => g.algorithms)
