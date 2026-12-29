'use client'
import type { ScannerPort, ScanStatus, ScanResult } from './ports.ts'
export function createScanner(update: (s: ScanStatus) => void = () => { }): ScannerPort {
  let status: ScanStatus = 'idle', id = 0, worker: Worker | undefined, abort: (() => void) | undefined
  let canWork = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined'
  function set(s: ScanStatus) { status = s; update(s) }
  function release() { worker?.terminate(); worker = undefined }
  function cancel() {
    if (!abort) return
    id++; release(); abort(); abort = undefined; set('idle')
  }
  return {
    getStatus: () => status, cancel, dispose() { cancel(); release() },
    async scan(source, { sourceLabel, signal } = {}) {
      cancel()
      signal?.throwIfAborted()
      const job = ++id
      const cancelled = new Promise<never>((_, reject) => { abort = () => reject(new DOMException('Cancelled', 'AbortError')) })
      signal?.addEventListener('abort', cancel, { once: true })
      set('loading-model')
      function loaded() { if (job === id) set('scanning') }
      async function run() {
        if (canWork) {
          try {
            const w = worker ??= new Worker(new URL('./scanner.worker.ts', import.meta.url), { type: 'module' })
            const image = await createImageBitmap(source)
            if (job !== id) { image.close(); return null }
            return await new Promise<ScanResult | null>((resolve, reject) => {
              w.onerror = reject
              w.onmessageerror = reject
              w.onmessage = ({ data }) => {
                if (data.id !== job) return
                if (data.loaded) loaded()
                else if (data.fallback) reject(Error('Worker canvas unsupported'))
                else resolve(data.result)
              }
              w.postMessage({ id: job, image }, [image])
            })
          } catch {
            if (job !== id) return null
            release(); canWork = false
          }
        }
        const { recognize } = await import('./recognition.ts')
        if (job !== id) return null
        return recognize(source, loaded)
      }
      try {
        const result = await Promise.race([run(), cancelled])
        if (job !== id) throw new DOMException('Cancelled', 'AbortError')
        set('ready')
        return result ? { ...result, sourceLabel } : null
      } catch (error) { if (job === id) set('error'); throw error }
      finally {
        signal?.removeEventListener('abort', cancel)
        if (job === id) abort = undefined
      }
    }
  }
}
