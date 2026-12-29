'use client'
import { useState } from 'react'
import { useWorkspace } from './workspace'
import { sanConverter } from '@/lib/chess-fen'
import type { Folder, SavedPosition } from '@/lib/ports'
import { OrganizationFields, organization } from './organization'
export default function Save({ fen }: { fen: string }) {
  const { db } = useWorkspace(),
    [mode, set] = useState(''),
    [message, report] = useState(''),
    [saved, remember] = useState<SavedPosition>(),
    [busy, run] = useState(false)
  const [folders, setFolders] = useState<Folder[]>([])
  async function open(next: string) {
    if (!db) return
    try {
      setFolders(await db.folders())
      report('')
      set(next)
    } catch {
      report('Unable to read folders.')
    }
  }
  const card = mode === 'card'
  return (
    <>
      <div className="actions">
        <button
          className="solid"
          data-testid="save-position"
          disabled={busy}
          onClick={() => open('save')}
        >
          Save position
        </button>
        <button
          className="btn"
          data-testid="create-card"
          disabled={busy}
          onClick={() => open('card')}
        >
          Create card
        </button>
      </div>
      {mode && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!db || busy) return
            const data = new FormData(e.currentTarget),
              now = Date.now(),
              solution = String(data.get('solution') ?? '').trim()
            run(true)
            try {
              const row: SavedPosition = {
                id: crypto.randomUUID(),
                fen,
                notes: '',
                createdAt: now,
                updatedAt: now,
                repetitions: 0,
                intervalDays: 0,
                easeFactor: 2.5,
                dueAt: now,
                ...saved,
                ...organization(data),
                title: String(data.get('title')).trim() || 'Position',
                ...(card
                  ? {
                      solutionUci: solution,
                      solutionSan: solution
                        .split(' ')
                        .map(sanConverter(fen))
                        .join(' '),
                    }
                  : {}),
              }
              await db.save(row)
              remember(row)
              report(card ? 'Card ready for review.' : 'Saved to library.')
              set('')
            } catch {
              report(
                card
                  ? 'Check that the solution is legal and uses UCI notation.'
                  : 'Unable to save. Check device storage.',
              )
            } finally {
              run(false)
            }
          }}
        >
          <input
            data-testid="position-title"
            aria-label="Position title"
            name="title"
            defaultValue={saved?.title ?? 'New position'}
            maxLength={120}
            required
          />
          <OrganizationFields folders={folders} position={saved} />
          {card && (
            <input
              name="solution"
              data-testid="solution-uci"
              aria-label="Solution in UCI notation"
              placeholder="Solution, e.g. f1c4"
              required
            />
          )}
          <div className="actions">
            <button
              disabled={busy}
              className="solid"
              data-testid={card ? 'card-confirm' : 'save-confirm'}
            >
              Save
            </button>
            <button type="button" className="btn" onClick={() => set('')}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {message && <p role="status">{message}</p>}
    </>
  )
}
