import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { eachOnLine } from '../lib/grid.ts'

export type Painter = {
  /** Fills the grid. Return each square's color as 0xRRGGBB. */
  pixels: (color: (index: number) => number) => void
  ctx: CanvasRenderingContext2D
  /** Canvas pixels per square. Can be fractional. */
  cell: number
  /** The site's accent color, from --accent in styles.css. */
  accent: string
  /** White (0) through to the accent color (1), as 0xRRGGBB. */
  tint: (amount: number) => number
}

/** Fills one square exactly, even when squares are a fractional number of pixels. */
export function fillSquare(ctx: CanvasRenderingContext2D, cell: number, x: number, y: number) {
  const left = Math.round(x * cell)
  const top = Math.round(y * cell)
  ctx.fillRect(left, top, Math.round((x + 1) * cell) - left, Math.round((y + 1) * cell) - top)
}

type Props = {
  size: number
  /** Called whenever it changes, and when the canvas resizes. */
  paint: (painter: Painter) => void
  label: string
  /** Called for every square a press or drag passes over. `first` marks a new press. */
  onDraw?: (x: number, y: number, first: boolean) => void
  children?: ReactNode
}

/** Turns pointer drags into grid squares, filling gaps when the pointer moves fast. */
function DrawLayer({ size, onDraw }: { size: number; onDraw: NonNullable<Props['onDraw']> }) {
  const last = useRef({ x: 0, y: 0 })
  const squareAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const along = (offset: number, length: number) => Math.min(size - 1, Math.max(0, Math.floor((offset / length) * size)))
    return { x: along(e.clientX - box.left, box.width), y: along(e.clientY - box.top, box.height) }
  }
  return (
    <div
      className="draw-layer"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        last.current = squareAt(e)
        onDraw(last.current.x, last.current.y, true)
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        const from = last.current
        const to = squareAt(e)
        if (to.x === from.x && to.y === from.y) return
        eachOnLine(from.x, from.y, to.x, to.y, (x, y) => {
          if (x !== from.x || y !== from.y) onDraw(x, y, false)
        })
        last.current = to
      }}
    />
  )
}

/** A square grid of chunky pixels. Its overall size stays put as the grid changes. */
export function PixelCanvas({ size, paint, label, onDraw, children }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const small = useRef<{ canvas: HTMLCanvasElement; image: ImageData } | null>(null)
  const [side, setSide] = useState(0)
  const ratio = window.devicePixelRatio || 1

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSide(Math.floor(Math.min(width, height) * (window.devicePixelRatio || 1)))
    })
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !side) return
    const cell = side / size
    if (small.current?.canvas.width !== size) {
      const offscreen = document.createElement('canvas')
      offscreen.width = offscreen.height = size
      small.current = { canvas: offscreen, image: new ImageData(size, size) }
    }
    const { canvas: source, image } = small.current
    const pixels: Painter['pixels'] = (color) => {
      const data = image.data
      for (let i = 0, p = 0; i < size * size; i++, p += 4) {
        const c = color(i)
        data[p] = c >> 16
        data[p + 1] = (c >> 8) & 255
        data[p + 2] = c & 255
        data[p + 3] = 255
      }
      source.getContext('2d')!.putImageData(image, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(source, 0, 0, side, side)
      // Hairlines keep every square readable, even inside solid areas.
      if (cell >= 4) {
        ctx.fillStyle = 'rgba(128, 128, 128, 0.28)'
        for (let i = 1; i < size; i++) {
          ctx.fillRect(Math.round(i * cell), 0, 1, side)
          ctx.fillRect(0, Math.round(i * cell), side, 1)
        }
      }
    }
    // Reading it back from the canvas turns any CSS color into #rrggbb.
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent')
    const accent = String(ctx.fillStyle)
    const rgb = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16))
    const tint = (amount: number) =>
      rgb.reduce((color, channel) => (color << 8) | Math.round(255 + (channel - 255) * amount), 0)
    paint({ pixels, ctx, cell, accent, tint })
  }, [paint, side, size])

  return (
    <div className="canvas-box" ref={box}>
      <div className="canvas-frame" style={{ width: side / ratio, height: side / ratio }}>
        <canvas ref={canvas} width={side} height={side} role="img" aria-label={label} />
        {onDraw && <DrawLayer size={size} onDraw={onDraw} />}
        {children}
      </div>
    </div>
  )
}
