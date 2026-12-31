/** Visits every square on a straight line between two squares, ends included. */
export function eachOnLine(x0: number, y0: number, x1: number, y1: number, visit: (x: number, y: number) => void) {
  const count = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= count; i++) {
    const along = count === 0 ? 0 : i / count
    visit(Math.round(x0 + (x1 - x0) * along), Math.round(y0 + (y1 - y0) * along))
  }
}

export type Shape = 'square' | 'circle' | 'leaf'
/** Whether a point is inside a shape that fills the grid. Both run from 0 to 1. */
export function insideShape(shape: Shape, x: number, y: number) {
  if (shape === 'circle') return Math.hypot(x - 0.5, y - 0.5) < 0.47
  if (shape === 'leaf') return y > 0.03 && y < 0.95 && Math.abs(x - 0.5) < 0.38 * Math.sin((Math.PI * (y - 0.03)) / 0.92) ** 0.8
  return x > 0.02 && x < 0.98 && y > 0.02 && y < 0.98
}

export const shuffled = <T>(items: T[], random: () => number) => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}
