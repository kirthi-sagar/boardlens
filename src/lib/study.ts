import { position } from './chess-fen.ts'
import type { SavedPosition } from './ports.ts'
export function answer(card: SavedPosition, attempt: string) {
  if (!card.solutionUci) throw Error('Missing solution')
  const game = position(card.fen)
  const expected = card.solutionUci.split(' ')[0]
  try {
    const m = game.move(attempt)
    return { legal: true, correct: m.from + m.to + (m.promotion ?? '') === expected, fen: game.fen() }
  } catch { return { legal: false, correct: false, fen: card.fen } }
}
