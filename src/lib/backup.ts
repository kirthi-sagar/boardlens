import { z } from 'zod'
import { position, sanConverter } from './chess-fen.ts'
import { moveToken } from './uci.ts'
import type { SavedPosition } from './ports.ts'
const time = z.number().int().nonnegative().max(8640000000000000)
const id = z.string().min(1).max(128)
const label = z.string().max(500)
export const settings = z.strictObject({
  theme: z.enum(['light', 'dark', 'system']), boardTheme: label, orientation: z.enum(['white', 'black']),
  coordinates: z.boolean(), offlineRequested: z.boolean(), engine: z.strictObject({
    multiPV: z.number().int().min(1).max(5), depth: z.number().int().min(1).max(99), arrows: z.boolean()
  })
})
export const folderSchema = z.strictObject({ id, name: label.min(1), createdAt: time })
export const recordSchema = z.strictObject({
  id, title: label, fen: z.string().max(150), folder: id.nullable(), tags: z.array(label).max(100),
  notes: z.string().max(100000), sourceLabel: label.optional(), solutionSan: label.optional(),
  solutionUci: z.string().max(500).optional(), easeFactor: z.number().min(1.3).max(100),
  intervalDays: z.number().int().min(0).max(1000000), repetitions: z.number().int().nonnegative(),
  dueAt: time, lastReviewedAt: time.optional(), createdAt: time, updatedAt: time,
  thumbnailBlob: z.string().max(1500000).regex(/^data:image\/(png|webp);base64,[a-zA-Z0-9+/]+=*$/).optional()
}).superRefine((p, ctx) => {
  try {
    position(p.fen)
    if (p.solutionUci !== undefined) {
      const tokens = p.solutionUci.split(' ')
      if (!tokens.every(t => moveToken.test(t))) throw Error()
      const san = tokens.map(sanConverter(p.fen)).join(' ')
      if (p.solutionSan && san !== p.solutionSan) throw Error()
    } else if (p.solutionSan) throw Error()
  } catch { ctx.addIssue({ code: 'custom', message: 'Invalid FEN or solution' }) }
})
const schema = z.strictObject({ schemaVersion: z.literal(1), settings, folders: z.array(folderSchema), positions: z.array(recordSchema) })
export async function encode(p: SavedPosition) {
  const { thumbnailBlob: blob, ...rest } = p
  if (!blob) return recordSchema.parse(rest)
  const thumbnailBlob = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  return recordSchema.parse({ ...rest, thumbnailBlob })
}
export function validateBackup(data: string) {
  if (data.length > 64 * 1024 ** 2) throw Error('Backup exceeds 64 MiB text limit')
  const parsed = schema.parse(JSON.parse(data))
  const folders = new Set(parsed.folders.map(f => f.id))
  if (folders.size !== parsed.folders.length || new Set(parsed.positions.map(p => p.id)).size !== parsed.positions.length)
    throw Error('Duplicate IDs')
  const positions: SavedPosition[] = parsed.positions.map(({ thumbnailBlob: uri, ...p }) => {
    if (p.folder && !folders.has(p.folder)) throw Error('Missing folder')
    if (!uri) return p
    const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0))
    const type = uri.slice(5, uri.indexOf(';'))
    if (type === 'image/png' ? bytes[0] !== 137 || bytes[1] !== 80 : String.fromCharCode(...bytes.slice(8, 12)) !== 'WEBP') throw Error('Invalid thumbnail')
    return { ...p, thumbnailBlob: new Blob([bytes], { type }) }
  })
  return { ...parsed, positions }
}
