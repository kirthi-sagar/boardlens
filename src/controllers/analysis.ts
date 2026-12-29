'use client'
import { useState, useEffect, useMemo } from 'react'
import type { ComponentProps } from 'react'
import type { Chessboard } from 'react-chessboard'
import type { EngineConfig, ScanResult, Orientation, Square, Color } from '../lib/ports.ts'
import { History, compose, position, candidateRights } from '../lib/chess-fen.ts'
import { useStockfish } from '../lib/use-stockfish.ts'
import { handoff } from '../lib/handoff.ts'
import { moveToken } from '../lib/uci.ts'

type Options = NonNullable<ComponentProps<typeof Chessboard>['options']>
export function editSquare(board: string, square: Square, piece: string | null) {
  if (piece !== null && !/^[KQRBNPkqrbnp]$/.test(piece)) throw Error('Unknown piece')
  const rows = board.split('/').map(r => r.replace(/\d/g, n => '.'.repeat(Number(n))).split(''))
  const row = rows[8 - Number(square[1])]
  if (!row || row.length !== 8) throw Error('Invalid board')
  row[square.charCodeAt(0) - 97] = piece ?? '.'
  return rows.map(r => r.join('').replace(/\.+/g, run => String(run.length))).join('/')
}
export function useAnalysis(scan: ScanResult, initial: EngineConfig) {
  const engine = useStockfish()
  const [config, configure] = useState(initial)
  const [orientation, orient] = useState<Orientation>(scan.orientation)
  const [fen, setFen] = useState(scan.fen)
  const [history, setHistory] = useState<History>()
  const [paused, pause] = useState(false)
  const [error, report] = useState('')
  const [promotion, prompt] = useState<{ from: string; to: string }>()
  const [placement = '', turn = 'w', rights = '-', ep = '-', half = '0', full = '1'] = fen.split(' ')
  const legality = useMemo(() => {
    try { return { game: position(fen), message: '' } }
    catch (e) { return { message: e instanceof Error ? e.message : 'Illegal position' } }
  }, [fen])
  useEffect(() => {
    if (history && !paused && legality.game && !legality.game.isGameOver()) engine.start(fen, config)
    else engine.stop()
  }, [history, paused, fen, legality, config, engine.start, engine.stop])
  useEffect(() => { handoff({ ...scan, fen, placement, orientation }) }, [fen, placement, orientation, scan])
  function edit(next: string) {
    setHistory(undefined); setFen(next); prompt(undefined); report('')
  }
  function place(square: Square, piece: string | null) {
    const next = editSquare(placement, square, piece)
    const flags = [...rights].filter(r => candidateRights(next).includes(r)).join('')
    edit(compose(next, turn as Color, flags, '-', Number(half), Number(full)))
  }
  function confirm() {
    if (!legality.game) return false
    setHistory(new History(fen)); pause(false); return true
  }
  function move(from: string, to: string, promote?: string) {
    if (!history || !legality.game) return false
    if (!promote && legality.game.moves({ verbose: true }).some(m => m.from === from && m.to === to && m.promotion)) {
      prompt({ from, to }); return false
    }
    try {
      setFen(history.play(from, to, promote).fen()); report(''); prompt(undefined); return true
    } catch { report('Illegal move'); return false }
  }
  const best = engine.bestMove
  const options: Options = {
    position: placement, boardOrientation: orientation, allowDragging: !!history,
    onPieceDrop: ({ sourceSquare, targetSquare }) => !!targetSquare && move(sourceSquare, targetSquare),
    arrows: history && config.arrows && best && moveToken.test(best) ?
      [{ startSquare: best.slice(0, 2), endSquare: best.slice(2, 4), color: 'rgba(28,164,102,0.8)' }] : []
  }
  return {
    options, fen, metadata: { turn, rights, ep, half, full }, legality: legality.message,
    terminal: legality.game?.isGameOver(), checkmate: legality.game?.isCheckmate(), inCheck: legality.game?.inCheck(),
    editing: !history, warning: !scan.reliable && !history, flags: scan.lowConfidenceSquares, move, place,
    flip: () => orient(orientation === 'white' ? 'black' : 'white'), edit, confirm, error,
    engine, config, configure, pause, paused, promotion, cancelPromotion: () => prompt(undefined),
    san: history?.moves.slice() ?? [], cursor: history?.cursor ?? 0,
    navigate: (index: number) => { if (history) { setFen(history.current(index).fen()); prompt(undefined) } }
  }
}
