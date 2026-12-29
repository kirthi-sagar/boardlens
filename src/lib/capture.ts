'use client'
import type { Rect, CapturePort } from './ports.ts'
import { bounds, type Rotation } from './crop-math.ts'

export function crop(image: HTMLCanvasElement | ImageBitmap | HTMLVideoElement, rect?: Rect, rotation: Rotation = 0): Promise<Blob> {
  const w = 'videoWidth' in image ? image.videoWidth : image.width
  const h = 'videoHeight' in image ? image.videoHeight : image.height
  const { x, y, width, height } = bounds(rect ?? { x: 0, y: 0, width: w, height: h }, w, h)
  const canvas = document.createElement('canvas')
  const swap = rotation % 180 !== 0
  const scale = Math.min(1, 8192 / Math.max(width, height), Math.sqrt(16_000_000 / (width * height)))
  canvas.width = Math.max(1, Math.round((swap ? height : width) * scale))
  canvas.height = Math.max(1, Math.round((swap ? width : height) * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable')
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate(rotation * Math.PI / 180)
  ctx.scale(scale, scale)
  ctx.drawImage(image, x, y, width, height, -width / 2, -height / 2, width, height)
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    canvas.width = canvas.height = 0
    if (blob) resolve(blob)
    else reject(Error('Could not encode image'))
  }, 'image/png'))
}
export function waitFor(video: HTMLVideoElement, event: string) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(fail, 15000)
    function cleanup() { clearTimeout(timer); video.removeEventListener(event, done); video.removeEventListener('error', fail) }
    function fail() { cleanup(); reject(Error('Media could not be decoded')) }
    function done() { cleanup(); resolve() }
    video.addEventListener(event, done)
    video.addEventListener('error', fail)
  })
}
export const display: CapturePort = {
  available: () => typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function',
  async capture() {
    if (!display.available()) throw Error('Screen capture unavailable. Upload or paste an image.')
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
    try {
      video.srcObject = stream
      await Promise.all([video.play(), video.readyState >= 2 ? Promise.resolve() : waitFor(video, 'loadeddata')])
      if (!video.videoWidth || !stream.getVideoTracks().some(t => t.readyState === 'live')) throw Error('Capture ended')
      return crop(video)
    } finally {
      stream.getTracks().forEach(t => t.stop())
      video.srcObject = null
    }
  }
}
export async function decode(file: Blob) {
  if (!/^image\/(png|jpeg|webp|gif|bmp)$/.test(file.type) || file.size > 64 * 1024 ** 2) throw Error('Choose a supported image up to 64 MiB')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  if (bitmap.width * bitmap.height > 64_000_000) { bitmap.close(); throw Error('Image exceeds 64 megapixels') }
  return bitmap
}
export function listenPaste(accept: (file: File) => void) {
  function paste(event: ClipboardEvent) {
    const item = Array.from(event.clipboardData?.items ?? []).find(i => i.kind === 'file' && i.type.startsWith('image/'))
    const file = item?.getAsFile()
    if (file) { event.preventDefault(); accept(file) }
  }
  window.addEventListener('paste', paste)
  return () => window.removeEventListener('paste', paste)
}
