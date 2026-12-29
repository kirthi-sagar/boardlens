'use client'
import { useState } from 'react'
import type { Folder, SavedPosition } from '@/lib/ports'
import { useWorkspace } from './workspace'

export function organization(data: FormData) {
  const tags = new Map<string, string>()
  for (const raw of String(data.get('tags') ?? '').split(',')) {
    const tag = raw.trim()
    if (tag && !tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag)
  }
  return {
    folder: String(data.get('folder') ?? '') || null,
    tags: [...tags.values()],
  }
}

export function OrganizationFields({
  folders,
  position,
}: {
  folders: Folder[]
  position?: SavedPosition
}) {
  return (
    <>
      <label>
        Folder
        <select name="folder" defaultValue={position?.folder ?? ''}>
          <option value="">Unfiled</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tags (comma-separated)
        <input
          className="w-full"
          name="tags"
          placeholder="Forks, Endgames"
          defaultValue={position?.tags.join(', ')}
          onChange={(e) => {
            const tags = e.target.value
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
            e.target.setCustomValidity(
              tags.length > 100 || tags.some((t) => t.length > 500)
                ? 'Use up to 100 tags of 500 characters each.'
                : '',
            )
          }}
        />
      </label>
    </>
  )
}

export function FolderManager({
  folders,
  active,
  reload,
}: {
  folders: Folder[]
  active?: Folder
  reload: (id: string) => Promise<void>
}) {
  const { db } = useWorkspace()
  const [mode, setMode] = useState<'new' | 'rename' | 'delete'>(),
    [error, report] = useState(''),
    [busy, setBusy] = useState(false)
  if (!mode)
    return (
      <div className="actions">
        <button className="btn" disabled={!db} onClick={() => setMode('new')}>
          New folder
        </button>
        {active && (
          <>
            <button className="btn" onClick={() => setMode('rename')}>
              Rename
            </button>
            <button className="btn" onClick={() => setMode('delete')}>
              Delete folder
            </button>
          </>
        )}
      </div>
    )
  return (
    <form
      className="actions"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!db || busy) return
        const name = String(
          new FormData(e.currentTarget).get('name') ?? '',
        ).trim()
        const current = mode === 'rename' ? active : undefined
        if (mode !== 'delete') {
          if (!name) return report('Enter a folder name.')
          if (
            folders.some(
              (f) =>
                f.id !== current?.id &&
                f.name.trim().toLowerCase() === name.toLowerCase(),
            )
          )
            return report('That folder already exists.')
        }
        setBusy(true)
        try {
          if (mode === 'delete' && active) {
            await db.removeFolder(active.id)
            await reload('')
          } else {
            const folder = {
              ...(current ?? {
                id: crypto.randomUUID(),
                createdAt: Date.now(),
              }),
              name,
            }
            await db.saveFolder(folder)
            await reload(folder.id)
          }
          setMode(undefined)
          report('')
        } catch {
          report('Could not update folders. Please try again.')
        } finally {
          setBusy(false)
        }
      }}
    >
      {mode === 'delete' ? (
        <p>
          Delete “{active?.name}”? Positions will move to Unfiled and keep their
          tags.
        </p>
      ) : (
        <input
          aria-label="Folder name"
          name="name"
          placeholder="Folder name"
          autoFocus
          defaultValue={mode === 'rename' ? active?.name : ''}
          required
          maxLength={500}
        />
      )}
      <button className="solid" disabled={busy}>
        {mode === 'delete'
          ? 'Confirm deletion'
          : mode === 'new'
            ? 'Create folder'
            : 'Save name'}
      </button>
      <button
        className="btn"
        type="button"
        disabled={busy}
        onClick={() => {
          setMode(undefined)
          report('')
        }}
      >
        Cancel
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
