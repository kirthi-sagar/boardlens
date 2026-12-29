import 'fake-indexeddb/auto'
import { test, expect, vi } from 'vitest'
import { Chess } from 'chess.js'
import { position, compose, sanConverter, candidateRights, History } from '../../src/lib/chess-fen'
import { newPosition, importGames, exportGames } from '../../src/lib/games'
import { openLibrary } from '../../src/lib/db'
import { share } from '../../src/lib/external-links'
import { parseInfo } from '../../src/lib/uci'
import { schedule } from '../../src/lib/sm2'
import { viewport } from '../../src/lib/crop-math'
const fen = new Chess().fen()
test('bulk organization merges tags, preserves history and rolls back invalid batches', async () => {
  const db = await openLibrary(crypto.randomUUID())
  try {
    await db.saveFolder({ id: 'study', name: 'Study', createdAt: 1 })
    for (const id of ['a', 'b', 'c']) {
      await db.save({ ...newPosition(fen, id), id, tags: [id], repetitions: 4 })
    }
    const rows = await db.organize(['a','b'], ['A','Fork','fork'], 'study')
    expect(rows.map(p => [p.folder, p.tags, p.repetitions])).toEqual([
      ['study', ['a','Fork'], 4], ['study', ['b','A','Fork'], 4], [null, ['c'], 4]
    ])
    await expect(db.organize(['a','b'], Array.from({length:98}, (_,i)=>String(i)), null)).rejects.toThrow()
    await expect(db.organize(['a'], [], 'missing')).rejects.toThrow()
    await expect(db.organize(['a','missing'], [], null)).rejects.toThrow()
    expect(await db.positions()).toEqual(rows)
    await db.organize(['a','b'], ['Review'])
    expect((await db.positions())[0]?.folder).toBe('study')
    await db.organize(['a','b'], [], null)
    expect((await db.positions())[0]).toMatchObject({folder:null,tags:['a','Fork','Review']})
  } finally { db.close() }
})
test('metadata and legality', () => {
  expect(candidateRights(fen.split(' ')[0]!)).toBe('KQkq')
  expect(() => position(compose('8/8/8/4k3/4K3/8/8/8'))).toThrow()
  expect(() => position(compose('8/8/8/4k3/8/4K3/8/8', 'w', 'Q'))).toThrow()
  expect(() => position(fen.replace(' - ', ' e6 '))).toThrow()
})
test('sequential SAN and history branching', () => {
  const history = new History(fen)
  history.play('e2', 'e4'); history.play('c7', 'c5'); history.current(1); history.play('e7', 'e5')
  expect(history.moves).toEqual(['e4', 'e5'])
  const line = parseInfo('info depth 4 score cp 70 pv e7e5 g1f3 b1b3', 'b', sanConverter(history.current(1).fen()))
  expect(line?.scoreCp).toBe(-70)
  expect(line?.pvSan).toEqual(['e5', 'Nf3'])
})
test('cancelled shares never construct an anchor', () => {
  const ask = vi.fn(() => false)
  expect(share('Lichess', fen, ask)).toBe(false)
  expect(ask).toHaveBeenCalledOnce()
})
test('PGN and FEN round trip', () => {
  const p = { ...newPosition(fen, 'Sample'), solutionUci: 'e2e4 e7e5' }
  for (const format of ['fen', 'pgn'] as const) {
    const imported = importGames(format, exportGames(format, [p, p]))
    expect(imported.errors).toEqual([])
    expect(imported.records.map(x => x.fen)).toEqual([fen, fen])
  }
})
test('validation, rollback, merge, due and folder deletion', async () => {
  const db = await openLibrary(crypto.randomUUID())
  try {
    expect(db.temporary).toBe(false)
    await db.saveFolder({ id: 'test', name: 'Study', createdAt: 1 })
    const p = { ...newPosition(fen, 'Opening'), solutionUci: 'e2e4', folder: 'test' }
    await db.save(p)
    const backup = await db.exportJson()
    await db.importJson(backup, 'merge')
    expect(await db.positions()).toHaveLength(1)
    await expect(db.importJson('{}', 'replace', true)).rejects.toThrow()
    await expect(db.importJson(backup, 'replace')).rejects.toThrow()
    expect(await db.exportJson()).toEqual(backup)
    await db.review(p.id, 'good')
    expect(await db.due()).toHaveLength(0)
    await db.removeFolder('test')
    expect((await db.positions())[0]?.folder).toBeNull()
    await db.importJson(backup, 'replace', true)
    expect(await db.due()).toHaveLength(1)
  } finally { db.close() }
})
test('crop and schedule boundary', () => {
  expect(viewport(800, 400, { x: 0, y: 0, width: 400, height: 400 }, 0).source(200, 200)).toEqual({ x: 400, y: 200 })
  expect(schedule(newPosition(fen, 'test'), 'again').intervalDays).toBe(1)
})

test('sharing requires fresh consent, with no opener or referral data', () => {
  const link = { href: '', rel: '', target: '', click: vi.fn() }
  const createElement = vi.fn(() => link)
  vi.stubGlobal('document', { createElement })
  try {
    const approve = vi.fn(() => true)
    share('Lichess', fen, approve)
    expect(link.href).toMatch(/^https:\/\/lichess\.org\/analysis\/standard\//)
    expect(link.rel).toBe('noopener noreferrer')
    expect(link.target).toBe('_blank')
    share('YouTube', 'tactics & endgames', approve)
    expect(link.href).toBe('https://www.youtube.com/results?search_query=tactics%20%26%20endgames')
    expect(approve).toHaveBeenCalledTimes(2)
    share('Chess.com', fen, () => false)
    expect(link.click).toHaveBeenCalledTimes(2)
    expect(createElement).toHaveBeenCalledTimes(2)
  } finally { vi.unstubAllGlobals() }
})
