import type { Rect } from './ports.ts'
export type Rotation = 0 | 90 | 180 | 270
export function bounds(rect: Rect, w: number, h: number): Rect {
  const x = Math.max(0, Math.floor(rect.x)), y = Math.max(0, Math.floor(rect.y))
  const width = Math.min(w, Math.ceil(rect.x + rect.width)) - x
  const height = Math.min(h, Math.ceil(rect.y + rect.height)) - y
  if (!(width > 0 && height > 0 && rect.width > 0 && rect.height > 0)) throw Error('Select an image region')
  return { x, y, width, height }
}
// Viewport and pointer coordinates are CSS pixels. DPR affects only the backing store.
export function viewport(w: number, h: number, view: Rect, rotation: Rotation, zoom = 1, panX = 0, panY = 0) {
  const swap = rotation % 180 !== 0
  const scale = Math.min(view.width / (swap ? h : w), view.height / (swap ? w : h)) * zoom
  if (!(scale > 0 && w > 0 && h > 0)) throw Error('Invalid viewport')
  const cx = view.x + view.width / 2 + panX, cy = view.y + view.height / 2 + panY
  const c = Math.round(Math.cos(rotation * Math.PI / 180)), s = Math.round(Math.sin(rotation * Math.PI / 180))
  function source(x: number, y: number) {
    return { x: w / 2 + ((x - cx) * c + (y - cy) * s) / scale, y: h / 2 + ((y - cy) * c - (x - cx) * s) / scale }
  }
  function screen(x: number, y: number) {
    return { x: cx + scale * ((x - w / 2) * c - (y - h / 2) * s), y: cy + scale * ((y - h / 2) * c + (x - w / 2) * s) }
  }
  function select(a: number, b: number, x: number, y: number) {
    const points = [source(a, b), source(a, y), source(x, b), source(x, y)]
    const xs = points.map(p => p.x), ys = points.map(p => p.y)
    const left = Math.min(...xs), top = Math.min(...ys)
    return bounds({ x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }, w, h)
  }
  return { source, screen, select, scale }
}
