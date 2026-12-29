import { Chess } from 'chess.js'
import { position } from './chess-fen.ts'
import type { SavedPosition } from './ports.ts'
export function newPosition(fen: string, title: string, now = Date.now()): SavedPosition {
  position(fen)
  return {
    fen, title, id: crypto.randomUUID(), folder: null, tags: [], notes: '', createdAt: now, updatedAt: now,
    easeFactor: 2.5, intervalDays: 0, repetitions: 0, dueAt: now
  }
}
export function exportGames(format: 'pgn' | 'fen', positions: SavedPosition[]) {
  return positions.map(p => {
    if (format === 'fen') return p.fen
    const game = position(p.fen)
    game.setHeader('Event', p.title.replace(/["\\\r\n]/g, ' '))
    for (const move of p.solutionUci?.split(' ') ?? []) game.move(move)
    return game.pgn()
  }).join(format === 'fen' ? '\n' : '\n\n')
}
export function importGames(format: 'pgn' | 'fen', text: string) {
  const records: SavedPosition[] = [], errors: string[] = []
  const entries = format === 'fen' ? text.split(/\r?\n/) : text.trim().split(/\r?\n\s*(?=\[Event\s)/)
  entries.forEach((entry, i) => {
    if (!entry.trim()) return
    try {
      if (format === 'fen') records.push(newPosition(entry.trim(), 'Position ' + (i + 1)))
      else {
        const game = new Chess()
        game.loadPgn(entry.trim())
        const moves = game.history({ verbose: true })
        const p = newPosition(moves[0]?.before ?? game.fen(), game.getHeaders().Event || 'Game ' + (i + 1))
        p.notes = moves.map(m => m.san).join(' ')
        records.push(p)
      }
    } catch { errors.push('Invalid ' + (format === 'fen' ? 'line ' : 'game ') + (i + 1)) }
  })
  return { records, errors }
}
