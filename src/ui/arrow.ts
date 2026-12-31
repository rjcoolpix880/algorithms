/** Draws a thin line ending in an open, 90 degree caret. Every arrow on the site uses this. */
export function drawArrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, head: number) {
  const length = Math.hypot(x1 - x0, y1 - y0)
  if (length === 0) return
  const [ux, uy] = [(x1 - x0) / length, (y1 - y0) / length]
  const arm = Math.min(head, length) * Math.SQRT1_2
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5 * (window.devicePixelRatio || 1)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  // Each arm points back at 45 degrees to the line.
  ctx.moveTo(x1 - (ux - uy) * arm, y1 - (uy + ux) * arm)
  ctx.lineTo(x1, y1)
  ctx.lineTo(x1 - (ux + uy) * arm, y1 - (uy - ux) * arm)
  ctx.stroke()
  ctx.restore()
}
