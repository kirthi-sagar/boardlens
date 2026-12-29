'use client'
import { useState, useEffect } from 'react'
import { BulkOrganize } from '@/components/bulk-organize'
import { useWorkspace } from '@/components/workspace'
import { handoff } from '@/lib/handoff'
import { download } from '@/lib/download'
import { validateBackup } from '@/lib/backup'
import type { Folder, SavedPosition } from '@/lib/ports'
import { FolderOpen, Tags } from 'lucide-react'
import {
  FolderManager,
  OrganizationFields,
  organization,
} from '@/components/organization'
export default function Library() {
  const { db } = useWorkspace(),
    [rows, set] = useState<SavedPosition[]>(),
    [query, search] = useState(''),
    [error, report] = useState(''),
    [sort, order] = useState('Recent')
  const [folders, setFolders] = useState<Folder[]>([]),
    [folder, selectFolder] = useState(''),
    [tag, selectTag] = useState(''),
    [editing, edit] = useState('')
  const [selected, select] = useState(new Set<string>())
  const [busy, setBusy] = useState(false)
  const [notice, notify] = useState('')
  useEffect(() => {
    select(new Set())
    notify('')
    edit('')
  }, [folder, tag, query])
  async function reload(id: string) {
    if (!db) return
    const [positions, list] = await Promise.all([db.positions(), db.folders()])
    set(positions)
    select(new Set())
    notify('')
    setFolders(list.sort((a, b) => a.name.localeCompare(b.name)))
    selectFolder(id)
    edit('')
    selectTag('')
    search('')
  }
  useEffect(() => {
    reload('').catch(() => report('Unable to read positions.'))
  }, [db])
  const tags = new Map<string, string>()
  for (const p of rows ?? [])
    for (const t of p.tags) if (t.trim()) tags.set(t.toLowerCase(), t)
  const active = folders.find((f) => f.id === folder)
  const visible = rows
    ?.filter(
      (p) =>
        (folder === '' ||
          p.folder === (folder === 'unfiled:' ? null : folder)) &&
        (!tag || p.tags.some((t) => t.toLowerCase() === tag)),
    )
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
      <section className="panel" aria-label="Organization">
        <div className="stack">
          <div className="actions">
            <label>
              <FolderOpen size={18} />
              Folder
              <select
                value={folder}
                onChange={(e) => {
                  selectFolder(e.target.value)
                  edit('')
                }}
              >
                <option value="">All folders</option>
                <option value="unfiled:">Unfiled</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <FolderManager
              key={folder}
              active={active}
              folders={folders}
              reload={reload}
            />
          </div>
          <div className="actions">
            <Tags size={18} />
            <strong className="text-sm">Tags</strong>
            {[...tags].sort().map(([key, name]) => (
              <button
                key={key}
                aria-pressed={tag === key}
                className={tag === key ? 'solid break-all' : 'btn break-all'}
                onClick={() => selectTag(tag === key ? '' : key)}
              >
                {name}
              </button>
            ))}
            {!tags.size && <p>Add tags when saving or editing a position.</p>}
            {(folder || tag || query) && (
              <button
                className="text-sm underline cursor-pointer"
                onClick={() => {
                  selectFolder('')
                  selectTag('')
                  search('')
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>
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
                await reload('')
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
      {visible && visible.length > 0 && !editing && (
        <BulkOrganize
          key={selected.size ? 'active' : 'idle'}
          folders={folders}
          total={visible.length}
          count={selected.size}
          busy={busy}
          toggleAll={(checked) => {
            notify('')
            select(new Set(checked ? visible.map((p) => p.id) : []))
          }}
          apply={async (tags, destination) => {
            if (!db || busy) return
            const ids = visible
              .filter((p) => selected.has(p.id))
              .map((p) => p.id)
            setBusy(true)
            report('')
            try {
              set(await db.organize(ids, tags, destination))
              select(new Set())
              notify(
                `Changes saved for ${ids.length} ${ids.length === 1 ? 'position' : 'positions'}.`,
              )
            } catch (err) {
              report(
                err instanceof RangeError
                  ? 'No changes saved. Each position can have up to 100 tags of 500 characters each.'
                  : 'No changes saved. Refresh the library and try again.',
              )
            } finally {
              setBusy(false)
            }
          }}
        />
      )}
      {notice && <p role="status">{notice}</p>}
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
          <article
            className={
              selected.has(p.id) ? 'panel ring-2 ring-primary' : 'panel'
            }
            key={p.id}
          >
            <div className="stack">
              <div className="flex items-center gap-3">
                {!editing && (
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 cursor-pointer"
                    disabled={busy}
                    aria-label={`Select ${p.title}`}
                    checked={selected.has(p.id)}
                    onChange={(e) => {
                      const next = new Set(selected)
                      if (e.target.checked) next.add(p.id)
                      else next.delete(p.id)
                      notify('')
                      select(next)
                    }}
                  />
                )}
                <h2 className="break-all">{p.title}</h2>
              </div>
              <p>
                {p.solutionUci ? 'Flashcard · ' : ''}
                {new Date(p.updatedAt).toLocaleDateString()} ·{' '}
                {p.fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move
              </p>
              <div className="actions text-sm text-primary">
                <FolderOpen size={16} />
                <span className="break-all">
                  {folders.find((f) => f.id === p.folder)?.name ?? 'Unfiled'}
                </span>
                {p.tags.map((t, i) => (
                  <button
                    key={i}
                    className="cursor-pointer rounded-md bg-primary/10 px-2 py-1 break-all hover:underline"
                    onClick={() => selectTag(t.toLowerCase())}
                  >
                    #{t}
                  </button>
                ))}
              </div>
              {editing === p.id ? (
                <form
                  className="stack"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    if (!db) return
                    const data = new FormData(e.currentTarget)
                    try {
                      await db.save({
                        ...p,
                        ...organization(data),
                        notes: String(data.get('notes') ?? ''),
                      })
                      set(await db.positions())
                      edit('')
                      report('')
                      selectTag('')
                      selectFolder('')
                      search('')
                    } catch {
                      report('Could not update this position.')
                    }
                  }}
                >
                  <OrganizationFields folders={folders} position={p} />
                  <label>
                    Notes
                    <textarea
                      className="w-full"
                      name="notes"
                      maxLength={100000}
                      defaultValue={p.notes}
                    />
                  </label>
                  <div className="actions">
                    <button className="solid">Save changes</button>
                    <button
                      className="btn"
                      type="button"
                      onClick={() => edit('')}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                p.notes && <p>{p.notes}</p>
              )}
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
                  onClick={() => edit(p.id)}
                  disabled={editing === p.id || selected.size > 0}
                >
                  Edit details
                </button>
                <button
                  className="btn"
                  disabled={selected.size > 0}
                  onClick={async () => {
                    if (
                      db &&
                      confirm(`Delete ${p.title} and its study history?`)
                    ) {
                      await db.remove(p.id)
                      set(await db.positions())
                      selectTag('')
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
