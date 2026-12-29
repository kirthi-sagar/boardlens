import { Chess } from 'chess.js'
import type { Color } from './ports.ts'
export function candidateRights(placement: string) {
  const ranks = placement.split('/').map(r => r.replace(/[1-8]/g, n => '.'.repeat(Number(n))))
  function rights(row: string | undefined, king: string, rook: string) {
    if (row?.[4] !== king) return ''
    return (row[7] === rook ? 'K' : '') + (row[0] === rook ? 'Q' : '')
  }
  return rights(ranks[7], 'K', 'R') + rights(ranks[0], 'k', 'r').toLowerCase() || '-'
}
export function compose(placement: string, turn: Color = 'w', rights = candidateRights(placement), ep = '-', half = 0, full = 1) {
  return [placement, turn, rights || '-', ep, half, full].join(' ')
}
export function position(fen: string) {
  const [board, turn, rights, ep, half, full] = fen.split(' ')
  if (!board || !turn || !rights || !ep || !half || !full || fen.split(' ').length !== 6 ||
    !/^[prnbqkPRNBQK1-8/]+$/.test(board) || !/^(-|K?Q?k?q?)$/.test(rights) ||
    !/^\d+$/.test(half) || !(/^[1-9]\d*$/.test(full)) || !Number.isSafeInteger(+half) || !Number.isSafeInteger(+full))
    throw Error('Invalid FEN fields')
  const game = new Chess(fen)
  if (rights !== '-' && [...rights].some(r => !candidateRights(board).includes(r))) throw Error('Check castling rights')
  if (ep !== '-') {
    const rank = turn === 'w' ? 6 : 3, step = turn === 'w' ? -1 : 1
    const at = (r: number) => game.board()[8 - r]?.[ep.charCodeAt(0) - 97]
    const pawn = at(rank + step)
    if (ep[1] !== String(rank) || at(rank) || at(rank - step) || pawn?.type !== 'p' || pawn.color === turn || +half !== 0)
      throw Error('Check en passant square')
  }
  const king = game.board().flat().find(p => p?.type === 'k' && p.color !== turn)
  if (!king || game.isAttacked(king.square, game.turn())) throw Error('The side that just moved is in check')
  return game
}
export function sanConverter(fen: string) {
  const game = new Chess(fen)
  return (token: string) => game.move({ from: token.slice(0, 2), to: token.slice(2, 4), promotion: token[4] }).san
}
export class History {
  initial: string
  moves: string[] = []
  cursor = 0
  constructor(fen: string) { position(fen); this.initial = fen }
  current(index = this.cursor) {
    if (!Number.isInteger(index) || index < 0 || index > this.moves.length) throw Error('Invalid move number')
    const game = position(this.initial)
    for (const move of this.moves.slice(0, index)) game.move(move)
    this.cursor = index
    return game
  }
  play(from: string, to: string, promotion = 'q') {
    const game = this.current()
    const move = game.move({ from, to, promotion })
    this.moves.splice(this.cursor++, Infinity, move.san)
    return game
  }
}
