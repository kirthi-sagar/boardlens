'use client'
import Dexie, { type Table } from 'dexie'
import type { AppSettings, Folder, LibraryPort, SavedPosition, Sm2Rating } from './ports.ts'
import { encode, folderSchema, settings, validateBackup } from './backup.ts'
import { schedule } from './sm2.ts'
import { exportGames } from './games.ts'
export const defaults: AppSettings = {
  theme: 'system', boardTheme: 'classic', coordinates: true, orientation: 'white',
  engine: { depth: 16, multiPV: 3, arrows: true }, offlineRequested: false
}
type Setting = { key: 'preferences'; value: AppSettings }
class Database extends Dexie {
  positions!: Table<SavedPosition, string>
  folders!: Table<Folder, string>
  settings!: Table<Setting, string>
  constructor(name: string) {
    super(name)
    this.version(1).stores({ positions: 'id,folder,*tags,dueAt,updatedAt', folders: 'id,name', settings: 'key' })
    this.on('versionchange', () => this.close())
  }
}
type Data = { positions: SavedPosition[]; folders: Folder[]; settings: AppSettings }
const empty = (): Data => ({ positions: [], folders: [], settings: defaults })
export async function openLibrary(name = 'boardlens', warn: (msg: string) => void = () => { }) {
  const db = new Database(name)
  let memory: Data | undefined
  try { await db.open() } catch {
    memory = empty()
    warn('Storage unavailable. This library is temporary. Export before closing the tab.')
  }
  let queue = Promise.resolve()
  async function read(): Promise<Data> {
    if (memory) return structuredClone(memory)
    return {
      positions: await db.positions.toArray(), folders: await db.folders.toArray(),
      settings: (await db.settings.get('preferences'))?.value ?? defaults
    }
  }
  async function mutate(change: (data: Data) => void) {
    if (memory) {
      const run = queue.then(() => {
        const data = structuredClone(memory!)
        change(data); memory = structuredClone(data)
      })
      queue = run.catch(() => { })
      return run
    }
    await db.transaction('rw', db.positions, db.folders, db.settings, async () => {
      const data = await read()
      const oldP = new Map(data.positions.map(p => [p.id, p]))
      const oldF = new Map(data.folders.map(f => [f.id, f]))
      change(data)
      const changedP = data.positions.filter(p => oldP.get(p.id) !== p)
      const changedF = data.folders.filter(f => oldF.get(f.id) !== f)
      data.positions.forEach(p => oldP.delete(p.id))
      data.folders.forEach(f => oldF.delete(f.id))
      await db.positions.bulkDelete([...oldP.keys()])
      await db.folders.bulkDelete([...oldF.keys()])
      await db.folders.bulkPut(changedF)
      await db.positions.bulkPut(changedP)
      await db.settings.put({ key: 'preferences', value: data.settings })
    })
  }
  function review(id: string, rating: Sm2Rating) {
    return mutate(data => {
      const i = data.positions.findIndex(p => p.id === id), card = data.positions[i]
      if (!card?.solutionUci) throw Error('Missing flashcard solution')
      const now = Date.now()
      data.positions[i] = { ...card, ...schedule(card, rating, now), updatedAt: now }
    })
  }
  const port: LibraryPort = {
    exportGames, review,
    async positions() { return memory ? structuredClone(memory.positions) : db.positions.toArray() },
    async folders() { return memory ? structuredClone(memory.folders) : db.folders.toArray() },
    async organize(ids, tags, folder) {
      const pending = new Set(ids)
      let result: SavedPosition[] = []
      await mutate(data => {
        if (folder != null && !data.folders.some(f => f.id === folder)) throw Error('Unknown folder')
        const updatedAt = Date.now()
        result = data.positions.map(p => {
          if (!pending.delete(p.id)) return p
          const merged = [...p.tags]
          const seen = new Set(merged.map(t => t.trim().toLowerCase()))
          for (const raw of tags) {
            const tag = raw.trim(), key = tag.toLowerCase()
            if (!tag || seen.has(key)) continue
            if (tag.length > 500 || merged.length >= 100) throw new RangeError('Tag limit exceeded')
            seen.add(key); merged.push(tag)
          }
          const destination = folder === undefined ? p.folder : folder
          if (merged.length === p.tags.length && destination === p.folder) return p
          return { ...p, tags: merged, folder: destination, updatedAt }
        })
        if (pending.size) throw Error('Missing position')
        data.positions = result
      })
      return result
    },
    async save(p) {
      await encode(p)
      await mutate(data => {
        if (p.folder && !data.folders.some(f => f.id === p.folder)) throw Error('Unknown folder')
        data.positions = [...data.positions.filter(x => x.id !== p.id), { ...p, updatedAt: Date.now() }]
      })
    },
    remove(id) { return mutate(d => { d.positions = d.positions.filter(p => p.id !== id) }) },
    saveFolder(folder) { return mutate(d => { d.folders = [...d.folders.filter(f => f.id !== folder.id), folderSchema.parse(folder)] }) },
    removeFolder(id) {
      return mutate(d => {
        d.folders = d.folders.filter(f => f.id !== id)
        d.positions = d.positions.map(p => p.folder === id ? { ...p, folder: null } : p)
      })
    },
    async due(now = Date.now()) {
      const rows = memory ? structuredClone(memory.positions) : await db.positions.where('dueAt').belowOrEqual(now).toArray()
      return rows.filter(p => p.solutionUci && p.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt)
    },
    async exportJson() {
      const data = memory ? await read() : await db.transaction('r', db.positions, db.folders, db.settings, read)
      return JSON.stringify({ schemaVersion: 1, ...data, positions: await Promise.all(data.positions.map(encode)) })
    },
    async importJson(raw, mode, confirmed = false) {
      const incoming = validateBackup(raw)
      if (mode === 'replace' && !confirmed) throw Error('Confirm replacement first')
      await mutate(d => {
        if (mode === 'replace') {
          d.positions = incoming.positions; d.folders = incoming.folders; d.settings = incoming.settings
          return
        }
        const remap = new Map<string, string>()
        const folders = new Map(d.folders.map(f => [f.id, f]))
        for (const f of incoming.folders) {
          const old = folders.get(f.id)
          if (old && old.name === f.name && old.createdAt === f.createdAt) continue
          const id = old ? crypto.randomUUID() : f.id
          remap.set(f.id, id); d.folders.push({ ...f, id })
        }
        const positions = new Map(d.positions.map(p => [p.id, p]))
        for (const p of incoming.positions) {
          if (p.folder) p.folder = remap.get(p.folder) ?? p.folder
          const old = positions.get(p.id)
          if (old) {
            const canonical = (row: SavedPosition) => JSON.stringify(row, Object.keys(row).sort())
            if (!old.thumbnailBlob && !p.thumbnailBlob && canonical(old) === canonical(p)) continue
            p.id = crypto.randomUUID()
          }
          d.positions.push(p)
        }
      })
    }
  }
  return {
    ...port, temporary: !!memory, close: () => db.close(),
    preferences: async () => memory ? structuredClone(memory.settings) : (await db.settings.get('preferences'))?.value ?? defaults,
    configure: (input: AppSettings) => mutate(d => { d.settings = settings.parse(input) }),
    clear: (confirmed: boolean) => mutate(d => { if (!confirmed) throw Error('Confirmation required'); Object.assign(d, empty()) })
  }
}
