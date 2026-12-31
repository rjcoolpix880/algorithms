# Algorithms

Interactive, visual explanations of algorithms, drawn on a chunky grid of squares. Each page shows one algorithm at work, with controls beside it and a plain explanation below.

**See it live: [rjaia.com/algorithms](https://rjaia.com/algorithms/)**

Every preset only changes settings you can see. Pick one, and whatever it changed is marked in salmon.

- **Patterns:** blue noise, Perlin noise, cellular automata, reaction-diffusion, wave function collapse, cutouts, stencil bridges
- **Space:** Voronoi, subdivision, circle packing, line of sight, mazes
- **Nature:** drunken walk, branching growth, L-system, differential growth, crystal growth, slime mold, flocking
- **Search:** pathfinding, genetic algorithm, simulated annealing

## Run it

```sh
npm install
npm run dev
```

`npm test` runs the tests, and `npm run build` writes a static site to `dist`. The build uses relative paths, so it can be hosted from any folder. Every push to `main` tests, builds and publishes the site.

## Find your way around

- `src/lib`: the algorithms, with no drawing code, and their tests
- `src/algorithms`: one page for each algorithm. `index.ts` lists them and sets the menus.
- `src/ui`: the shared layout, controls, canvas and playback
- `src/styles.css`: all the styling. Change `--accent` to recolor the whole site.
