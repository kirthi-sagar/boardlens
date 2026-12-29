'use client'
import { useRef, useState, useEffect } from 'react'
import { localVideo } from '@/lib/video'
import { Cropper, useLocalScan } from '@/components/cropper'
export default function Video() {
  const scan = useLocalScan(),
    video = useRef<HTMLVideoElement>(null),
    port = useRef<ReturnType<typeof localVideo> | null>(null)
  const [ready, set] = useState(false),
    [error, report] = useState('')
  useEffect(() => {
    const player = localVideo(video.current!)
    port.current = player
    return player.dispose
  }, [])
  return (
    <>
      <h1>Video</h1>
      <div className="split">
        <video
          className="aspect-video w-full rounded-xl bg-foreground/10"
          data-testid="video-player"
          ref={video}
          controls
          playsInline
          aria-label="Local video"
        />
        <section className="panel">
          <div className="stack">
            <h2>Capture a position</h2>
            <p>Choose a local video and pause on a clear view of the board.</p>
            <input
              type="file"
              accept="video/*"
              aria-label="Open video"
              data-testid="video-input"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                set(false)
                report('')
                try {
                  await port.current!.open(f)
                  set(true)
                } catch {
                  report('Could not play this video. Try MP4 or WebM.')
                }
              }}
            />
            <fieldset disabled={!ready} className="stack">
              <div className="actions">
                {[-5, -1, -1 / 30, 1 / 30, 1, 5].map((n) => (
                  <button
                    className="btn"
                    key={n}
                    onClick={() =>
                      port.current
                        ?.seek(video.current!.currentTime + n)
                        .catch(() => report('Cannot seek to this frame.'))
                    }
                  >
                    {n > 0 ? '+' : '−'}
                    {Math.abs(n) < 1 ? '1 frame' : Math.abs(n) + 's'}
                  </button>
                ))}
              </div>
              <button
                className="solid"
                data-testid="capture-frame"
                onClick={() =>
                  scan.open(port.current!.capture(), 'Video frame')
                }
              >
                Capture frame
              </button>
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <Cropper scan={scan} />
          </div>
        </section>
      </div>
    </>
  )
}
