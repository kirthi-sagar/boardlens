'use client'
import { useState } from 'react'
import type { Folder } from '@/lib/ports'

type Props = {
  folders: Folder[]
  count: number
  total: number
  toggleAll: (checked: boolean) => void
  apply: (tags: string[], folder?: string | null) => Promise<void>
  busy: boolean
}

export function BulkOrganize({
  folders,
  count,
  total,
  toggleAll,
  apply,
  busy,
}: Props) {
  const [tags, setTags] = useState('')
  const [destination, move] = useState('')
  const additions = tags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  return (
    <form
      className="stack"
      aria-label="Bulk organization"
      onSubmit={(e) => {
        e.preventDefault()
        if (!busy && count && (destination || additions.length)) {
          void apply(
            additions,
            destination === '' ? undefined : destination.slice(1) || null,
          )
        }
      }}
    >
      <div className="actions">
        <label className="cursor-pointer">
          <input
            className="size-5"
            type="checkbox"
            disabled={busy}
            checked={count === total}
            ref={(el) => {
              if (el) el.indeterminate = count > 0 && count < total
            }}
            onChange={(e) => toggleAll(e.target.checked)}
          />
          Select all ({total})
        </label>
        {count > 0 && (
          <>
            <strong className="text-sm text-primary" role="status">
              {count} selected
            </strong>
            <button
              className="ml-auto cursor-pointer text-sm underline"
              type="button"
              disabled={busy}
              onClick={() => toggleAll(false)}
            >
              Clear selection
            </button>
          </>
        )}
      </div>
      {count > 0 && (
        <fieldset
          disabled={busy}
          className="flex flex-wrap items-end gap-3 rounded-xl bg-primary/5 p-4"
        >
          <label className="flex min-w-0 grow flex-col !items-start">
            Add tags
            <input
              className="w-full"
              placeholder="Forks, Endgames"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
          </label>
          <label className="flex min-w-0 grow flex-col !items-start">
            Move to
            <select
              className="w-full"
              value={destination}
              onChange={(e) => move(e.target.value)}
            >
              <option value="">Keep current folders</option>
              <option value=":">Unfiled</option>
              {folders.map((f) => (
                <option value={':' + f.id} key={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="solid"
            disabled={!destination && !additions.length}
          >
            {busy ? 'Saving…' : 'Apply changes'}
          </button>
        </fieldset>
      )}
    </form>
  )
}
