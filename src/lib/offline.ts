'use client'
import type { OfflinePort } from './ports.ts'
export async function registerOffline() {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
  return navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
}
type Status = Awaited<ReturnType<OfflinePort['status']>>
async function send(action: 'cache' | 'clear' | 'status', progress?: (n: number, total: number) => void) {
  if (!await registerOffline()) throw Error('Offline caching requires a production build and Service Worker support')
  const registration = await navigator.serviceWorker.ready
  const worker = registration.active
  if (!worker) throw Error('Service Worker not active')
  return new Promise<Status>((resolve, reject) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = ({ data }) => {
      if (data.error || data.done) port1.close()
      if (data.error) reject(Error(data.error))
      else if (data.done) resolve(data)
      else progress?.(data.count, data.total)
    }
    worker.postMessage(action, [port2])
  })
}
export const offline: OfflinePort = { status: () => send('status'), async cache(p) { await send('cache', p) }, async clear() { await send('clear') } }
