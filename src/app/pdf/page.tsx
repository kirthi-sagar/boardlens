'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { localPdf } from '@/lib/pdf'
import { crop } from '@/lib/capture'
import { Cropper, useLocalScan } from '@/components/cropper'
export default function PDF() {
  const pdf = useMemo(localPdf, []),
    scan = useLocalScan(),
    host = useRef<HTMLDivElement>(null),
    job = useRef(0)
  const [page, set] = useState(0),
    [busy, run] = useState(false),
    [error, report] = useState(''),
    [zoom, scale] = useState(100),
    [locked, unlock] = useState<File>()
  useEffect(
    () => () => {
      job.current++
      void pdf.dispose()
    },
    [pdf],
  )
  async function show(n: number, file?: File, password?: string) {
    const id = ++job.current
    run(true)
    report('')
    unlock(undefined)
    pdf.cancel()
    host.current?.replaceChildren()
    set(0)
    try {
      if (file) await pdf.open(file, password)
      if (id !== job.current) return
      const canvas = await pdf.render(n)
      if (id !== job.current) return
      canvas.dataset.testid = 'pdf-page'
      canvas.style.width = '100%'
      host.current?.append(canvas)
      set(n)
    } catch (e) {
      if (id !== job.current) return
      if (file && String(e).toLowerCase().includes('password')) unlock(file)
      else report('Cannot display this page. Try another PDF.')
    } finally {
      if (id === job.current) run(false)
    }
  }
  return (
    <>
      <h1>PDF reader</h1>
      <div className="split">
        <div className="max-h-[70vh] overflow-auto rounded-xl bg-muted/10 p-3">
          {!page && (
            <p className="py-24 text-center">
              {busy ? 'Rendering page…' : 'No document open'}
            </p>
          )}
          <div ref={host} style={{ width: zoom + '%' }} />
        </div>
        <section className="panel">
          <div className="stack">
            <h2>Scan a diagram</h2>
            <p>
              Open a PDF on this device. Select a page or crop one board from a
              larger page.
            </p>
            <input
              data-testid="pdf-input"
              type="file"
              aria-label="Open PDF"
              accept="application/pdf"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void show(1, f)
                e.target.value = ''
              }}
            />
            {locked && (
              <form
                className="actions"
                onSubmit={(e) => {
                  e.preventDefault()
                  void show(
                    1,
                    locked,
                    String(new FormData(e.currentTarget).get('password')),
                  )
                }}
              >
                <input
                  name="password"
                  type="password"
                  aria-label="PDF password"
                  placeholder="PDF password"
                />
                <button className="btn">Unlock</button>
              </form>
            )}
            {busy && (
              <button
                className="btn"
                onClick={() => {
                  job.current++
                  void pdf.dispose()
                  run(false)
                }}
              >
                Cancel
              </button>
            )}
            {!!page && (
              <>
                <div className="actions">
                  <button
                    className="btn"
                    disabled={page === 1}
                    onClick={() => show(page - 1)}
                  >
                    Previous
                  </button>
                  {page} / {pdf.pageCount}
                  <button
                    className="btn"
                    disabled={page === pdf.pageCount}
                    onClick={() => show(page + 1)}
                  >
                    Next
                  </button>
                </div>
                <label>
                  Zoom {zoom}%
                  <input
                    type="range"
                    min="60"
                    max="250"
                    value={zoom}
                    onChange={(e) => scale(+e.target.value)}
                  />
                </label>
                <button
                  className="solid"
                  data-testid="scan-page"
                  onClick={() =>
                    scan.open(
                      crop(host.current!.firstChild as HTMLCanvasElement),
                      'PDF page ' + page,
                      true,
                    )
                  }
                >
                  Scan page
                </button>
                <button
                  className="btn"
                  onClick={() =>
                    scan.open(
                      crop(host.current!.firstChild as HTMLCanvasElement),
                      'PDF page ' + page,
                    )
                  }
                >
                  Crop region
                </button>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <Cropper scan={scan} />
          </div>
        </section>
      </div>
    </>
  )
}
