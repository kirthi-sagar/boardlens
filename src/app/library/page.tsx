'use client'
import { useState, useEffect } from 'react'
import { useWorkspace } from '@/components/workspace'
import { handoff } from '@/lib/handoff'
import { download } from '@/lib/download'
import { validateBackup } from '@/lib/backup'
import type { SavedPosition } from '@/lib/ports'
export default function Library() {
  const { db } = useWorkspace(),
    [rows, set] = useState<SavedPosition[]>(),
    [query, search] = useState(''),
    [error, report] = useState(''),
    [sort, order] = useState('Recent')
  useEffect(() => {
    db?.positions()
      .then(set)
      .catch(() => report('Unable to read positions.'))
  }, [db])
  const visible = rows
    ?.filter((p) =>
      [p.title, p.notes, ...p.tags]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'Recent'
        ? b.updatedAt - a.updatedAt
        : a.title.localeCompare(b.title),
    )
  return (
    <div className="stack">
      <h1>Library</h1>
      <div className="actions">
        <input
          type="search"
          className="grow"
          aria-label="Search library"
          placeholder="Search titles, tags or notes"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          <option>Recent</option>
          <option>Title</option>
        </select>
        <button
          disabled={!db}
          className="btn"
          onClick={async () =>
            download(await db!.exportJson(), 'boardlens', 'json')
          }
        >
          Back up
        </button>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-semibold">
          Restore or export
        </summary>
        <div className="actions mt-3">
          <input
            type="file"
            accept=".json"
            aria-label="Merge JSON backup"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file || !db) return
              e.target.value = ''
              try {
                const raw = await file.text(),
                  data = validateBackup(raw)
                if (
                  !confirm(
                    `Merge ${data.positions.length} positions and ${data.folders.length} folders into the library?`,
                  )
                )
                  return
                await db.importJson(raw, 'merge')
                set(await db.positions())
                report('')
              } catch {
                report('Could not merge this backup. Check the file.')
              }
            }}
          />
          {(['pgn', 'fen'] as const).map((format) => (
            <button
              key={format}
              className="btn"
              disabled={!visible?.length}
              onClick={() =>
                download(db!.exportGames(format, visible!), 'positions', format)
              }
            >
              Export {format.toUpperCase()}
            </button>
          ))}
        </div>
      </details>
      {error && <p role="alert">{error}</p>}
      {visible?.length === 0 && (
        <div className="panel text-center">
          <h2>
            {rows?.length ? 'No matching positions' : 'Your library is empty'}
          </h2>
          <p className="my-3">
            Save a position from the analysis board to study it here.
          </p>
          <a className="solid" href="/analyze">
            Open analysis
          </a>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {visible?.map((p) => (
          <article className="panel" key={p.id}>
            <div className="stack">
              <h2 className="break-all">{p.title}</h2>
              <p>
                {p.solutionUci ? 'Flashcard · ' : ''}
                {new Date(p.updatedAt).toLocaleDateString()} ·{' '}
                {p.fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move
              </p>
              <p>{p.notes}</p>
              <div className="actions">
                <button
                  className="solid"
                  onClick={() => {
                    handoff({
                      fen: p.fen,
                      placement: p.fen.split(' ')[0]!,
                      sourceLabel: p.title,
                      reliable: true,
                      lowConfidenceSquares: [],
                      orientation: 'white',
                      durationMs: 0,
                    })
                    location.assign('/analyze')
                  }}
                >
                  Analyze
                </button>
                <button
                  className="btn"
                  onClick={async () => {
                    const notes = prompt('Position notes', p.notes)
                    if (notes === null || !db) return
                    await db.save({ ...p, notes })
                    set(await db.positions())
                  }}
                >
                  Edit notes
                </button>
                <button
                  className="btn"
                  onClick={async () => {
                    if (
                      db &&
                      confirm(`Delete ${p.title} and its study history?`)
                    ) {
                      await db.remove(p.id)
                      set(await db.positions())
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
