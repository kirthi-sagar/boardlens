'use client'
import { localPdf } from '../lib/pdf.ts'
import { safeName } from '../lib/handoff.ts'
// UI requests only visible thumbnails. Limit concurrency independently of the view.
export function book() {
  const pdf = localPdf()
  const cache = new Map<number, HTMLCanvasElement>()
  const inflight = new Map<number, Promise<HTMLCanvasElement>>()
  const waiting: Array<() => void> = []
  let active: HTMLCanvasElement | undefined, revision = 0, busy = 0, name = '', page = 0
  function cancel() {
    revision++
    pdf.cancel()
    inflight.clear()
    waiting.splice(0).forEach(wake => wake())
    if (active) active.width = active.height = 0
    active = undefined
  }
  function release() {
    cancel()
    for (const canvas of cache.values()) canvas.width = canvas.height = 0
    cache.clear()
  }
  async function thumbnail(n: number) {
    const hit = cache.get(n)
    if (hit) { cache.delete(n); cache.set(n, hit); return hit }
    const pending = inflight.get(n)
    if (pending) return pending
    const id = revision
    const load = async () => {
      if (busy >= 2) await new Promise<void>(resolve => waiting.push(resolve))
      if (id !== revision) throw new DOMException('Cancelled', 'AbortError')
      busy++
      try {
        const canvas = await pdf.render(n, true)
        if (id !== revision) throw new DOMException('Cancelled', 'AbortError')
        cache.set(n, canvas)
        if (cache.size > 24) {
          const first = cache.keys().next().value!
          const old = cache.get(first)!
          old.width = old.height = 0
          cache.delete(first)
        }
        return canvas
      } finally { busy--; waiting.shift()?.() }
    }
    const request = load()
    inflight.set(n, request)
    try { return await request } finally { if (id === revision) inflight.delete(n) }
  }
  return {
    thumbnail, cancel,
    async open(file: File, password?: string) { release(); name = safeName(file.name); await pdf.open(file, password); return pdf.pageCount },
    async show(n: number) {
      cancel()
      const id = revision
      const canvas = await pdf.render(n)
      if (id !== revision) throw new DOMException('Cancelled', 'AbortError')
      active = canvas; page = n
      return active
    },
    get label() { return name + ' · p. ' + page },
    async scanSource() {
      if (!active) throw Error('Select a page first')
      return pdf.crop(active, { x: 0, y: 0, width: active.width, height: active.height })
    },
    async dispose() { release(); await pdf.dispose() }
  }
}
