'use client'
import type { Rect } from '../lib/ports.ts'
import { viewport, type Rotation } from '../lib/crop-math.ts'
// Canvas CSS dimensions are owned by the view. Geometry uses clientX/Y throughout.
export function renderCrop(canvas: HTMLCanvasElement, image: ImageBitmap, rotation: Rotation,
  selection?: Rect, zoom = 1, panX = 0, panY = 0) {
  const box = canvas.getBoundingClientRect()
  const map = viewport(image.width, image.height, box, rotation, zoom, panX, panY)
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(box.width * dpr)
  canvas.height = Math.round(box.height * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable')
  ctx.scale(dpr, dpr)
  ctx.save()
  ctx.translate(box.width / 2 + panX, box.height / 2 + panY)
  ctx.rotate(rotation * Math.PI / 180)
  ctx.scale(map.scale, map.scale)
  ctx.drawImage(image, -image.width / 2, -image.height / 2)
  ctx.restore()
  if (selection) {
    const { x, y, width, height } = selection
    const a = map.screen(x, y), b = map.screen(x + width, y + height)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#1ee7aa'
    ctx.strokeRect(a.x - box.x, a.y - box.y, b.x - a.x, b.y - a.y)
  }
  return map
}
