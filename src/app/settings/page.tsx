'use client'
import { useState, useEffect } from 'react'
import { CloudDownload, SlidersHorizontal } from 'lucide-react'
import { offline } from '@/lib/offline'
import { useWorkspace } from '@/components/workspace'
import { handoff } from '@/lib/handoff'
const production = process.env.NODE_ENV === 'production'
export default function Settings() {
  const { prefs, update, db } = useWorkspace()
  const [status, set] = useState<Awaited<ReturnType<typeof offline.status>>>(),
    [progress, track] = useState(0),
    [busy, run] = useState(false),
    [error, report] = useState('')
  useEffect(() => {
    if (production)
      offline
        .status()
        .then(set)
        .catch((e) => report(e.message))
  }, [])
  async function manage(clear = false) {
    if (
      clear &&
      !confirm(
        'Remove the offline pack? Saved positions will stay on this device.',
      )
    )
      return
    run(true)
    track(0)
    report('')
    set(undefined)
    try {
      if (clear) await offline.clear()
      else await offline.cache((n, total) => track(n / total))
      set(await offline.status())
    } catch (e) {
      report(String(e))
    } finally {
      run(false)
    }
  }
  return (
    <>
      <h1>Settings</h1>
      <div className="split">
        <section className="panel">
          <div className="stack">
            <CloudDownload className="text-primary" />
            <h2>Offline pack</h2>
            <p>
              Keep all seven pages, the scanner, PDF tools and Stockfish on this
              device. Your files stay private.
            </p>
            {!production && (
              <p>
                Offline downloads require the production export. Development
                preview stays online.
              </p>
            )}
            {busy && (
              <progress
                className="w-full"
                aria-label="Offline download"
                value={progress}
                max={1}
              />
            )}
            {status && (
              <>
                <p>
                  {(status.bytes / 1e6).toFixed(1)} of{' '}
                  {(status.total / 1e6).toFixed(1)} MB stored
                </p>
                {status.ready && (
                  <strong data-testid="offline-ready">Ready offline</strong>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="actions">
              <button
                className="solid"
                data-testid="cache-pack"
                disabled={!production || busy}
                onClick={() => manage()}
              >
                {busy ? 'Updating…' : 'Cache offline pack now'}
              </button>
              <button
                className="btn"
                disabled={!production || busy}
                onClick={() => manage(true)}
              >
                Clear offline cache
              </button>
            </div>
            <a className="text-sm underline" href="/licenses/notices.txt">
              Third-party licenses
            </a>
          </div>
        </section>
        <fieldset disabled={!db} className="panel min-w-0">
          <div className="stack">
            <SlidersHorizontal />
            <h2>Preferences</h2>
            <label>
              Theme
              <select
                value={prefs.theme}
                onChange={(e) =>
                  update({
                    ...prefs,
                    theme: e.target.value as typeof prefs.theme,
                  })
                }
              >
                {['system', 'light', 'dark'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Coordinates
              <input
                type="checkbox"
                checked={prefs.coordinates}
                onChange={(e) =>
                  update({ ...prefs, coordinates: e.target.checked })
                }
              />
            </label>
            <label>
              Engine arrows
              <input
                type="checkbox"
                checked={prefs.engine.arrows}
                onChange={(e) =>
                  update({
                    ...prefs,
                    engine: { ...prefs.engine, arrows: e.target.checked },
                  })
                }
              />
            </label>
            <label>
              Depth · {prefs.engine.depth}
              <input
                type="range"
                min={1}
                max={30}
                value={prefs.engine.depth}
                onChange={(e) =>
                  update({
                    ...prefs,
                    engine: { ...prefs.engine, depth: +e.target.value },
                  })
                }
              />
            </label>
            <button
              className="btn"
              onClick={async () => {
                if (
                  confirm(
                    'Permanently delete all saved positions, flashcards, folders and preferences?',
                  )
                ) {
                  await db?.clear(true)
                  handoff()
                  location.reload()
                }
              }}
            >
              Clear personal data
            </button>
          </div>
        </fieldset>
      </div>
    </>
  )
}
