'use client'
import { crop, waitFor } from './capture.ts'
import type { VideoPort } from './ports.ts'
export function localVideo(video: HTMLVideoElement): VideoPort {
  let url = ''
  function dispose() {
    video.pause()
    video.removeAttribute('src')
    video.load()
    if (url) URL.revokeObjectURL(url)
    url = ''
  }
  return {
    dispose,
    async open(file) {
      dispose()
      const next = url = URL.createObjectURL(file)
      video.src = next
      try { await waitFor(video, 'loadedmetadata') } catch (e) { if (next === url) dispose(); throw e }
    },
    async seek(seconds) {
      video.pause()
      const target = Math.max(0, Math.min(video.duration, seconds))
      if (target === video.currentTime && !video.seeking) return
      video.currentTime = target
      await waitFor(video, 'seeked')
    },
    async capture() {
      video.pause()
      if (video.seeking) await waitFor(video, 'seeked')
      if (video.readyState < 2) await waitFor(video, 'loadeddata')
      return crop(video)
    }
  }
}
