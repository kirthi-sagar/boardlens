'use client'
import { useEffect, useRef, useState } from 'react'
import { useScan } from '@/controllers/scan'
import { renderCrop } from '@/controllers/crop'
export function useLocalScan(paste = false) {
  return useScan(() => location.assign('/analyze'), paste)
}
export function Cropper({ scan: s }: { scan: ReturnType<typeof useScan> }) {
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    start = useRef<[number, number] | null>(null)
  const [zoom, set] = useState(1)
  const { image, rotation, region } = s
  useEffect(() => {
    if (!image) {
      dialog.current?.close()
      set(1)
      return
    }
    dialog.current?.showModal()
  }, [image])
  useEffect(() => {
    const el = canvas.current
    if (!el || !image) return
    const draw = () => {
      if (el.clientWidth) renderCrop(el, image, rotation, region, zoom)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(el)
    return () => observer.disconnect()
  }, [image, rotation, region, zoom])
  const busy = ['loading-model', 'scanning'].includes(s.status)
  return (
    <>
      {!image && s.error && <p role="alert">{s.error}</p>}
      <dialog
        ref={dialog}
        onCancel={s.cancel}
        aria-label="Crop diagram"
        className="panel m-auto w-xl max-w-[94vw] text-foreground backdrop:bg-foreground/50"
      >
        <div className="stack">
          <h2>Crop diagram</h2>
          <p>Drag around the board or scan the full image.</p>
          <canvas
            ref={canvas}
            className="h-[44vh] w-full touch-none cursor-crosshair"
            onPointerDown={(e) => {
              start.current = [e.clientX, e.clientY]
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!image || !start.current) return
              const map = renderCrop(
                e.currentTarget,
                image,
                rotation,
                region,
                zoom,
              )
              try {
                s.select(map.select(...start.current, e.clientX, e.clientY))
              } catch {
                s.select(undefined)
              }
            }}
            onLostPointerCapture={() => (start.current = null)}
          />
          <div className="actions">
            <button className="btn" onClick={s.turn}>
              Rotate
            </button>
            <button
              className="btn"
              onClick={() => {
                set(1)
                s.select(undefined)
              }}
            >
              Reset crop
            </button>
            <label>
              Zoom
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(e) => set(+e.target.value)}
              />
            </label>
          </div>
          <div className="actions">
            <button
              className="solid"
              data-testid="scan-full"
              disabled={busy}
              onClick={() => s.scan(true)}
            >
              Scan full image
            </button>
            <button
              className="btn"
              disabled={!region || busy}
              onClick={() => s.scan()}
            >
              Scan selection
            </button>
            <button className="btn" onClick={s.cancel}>
              Cancel
            </button>
          </div>
          <div role="status">{busy ? 'Scanning locally…' : s.error}</div>
        </div>
      </dialog>
    </>
  )
}
