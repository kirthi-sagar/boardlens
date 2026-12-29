'use client'
import { useState, useEffect } from 'react'
import { Chessboard } from 'react-chessboard'
import { DEFAULT_POSITION } from 'chess.js'
import { useAnalysis } from '@/controllers/analysis'
import { restore } from '@/lib/handoff'
import { position } from '@/lib/chess-fen'
import type { ScanResult, Square } from '@/lib/ports'
import { useWorkspace } from '@/components/workspace'
import Save from '@/components/save-position'

export default function Analyze() {
  const [scan, set] = useState<ScanResult>(),
    { db } = useWorkspace()
  useEffect(
    () =>
      set(
        restore() ?? {
          fen: DEFAULT_POSITION,
          placement: DEFAULT_POSITION.split(' ')[0]!,
          orientation: 'white',
          durationMs: 0,
          lowConfidenceSquares: [],
          reliable: true,
        },
      ),
    [],
  )
  return (
    <>
      <h1>Analyze</h1>
      {scan && db ? <Editor scan={scan} /> : <p>Opening board…</p>}
    </>
  )
}
function Editor({ scan }: { scan: ScanResult }) {
  const { prefs } = useWorkspace(),
    a = useAnalysis(scan, prefs.engine)
  const [piece, pick] = useState(''),
    [message, report] = useState('')
  const turn = a.metadata.turn === 'w' ? 'White' : 'Black'
  return (
    <div className="split" data-testid="position-editor">
      <div className="stack">
        <Chessboard
          options={{
            ...a.options,
            showNotation: prefs.coordinates,
            darkSquareStyle: { backgroundColor: '#789858' },
            lightSquareStyle: { backgroundColor: '#eeeed2' },
            onSquareClick: ({ square }) => {
              if (a.editing && piece)
                a.place(square as Square, piece === 'erase' ? null : piece)
            },
          }}
        />
        <div className="actions">
          <button className="btn" onClick={a.flip}>
            Flip board
          </button>
          <strong>{turn} to move</strong>
          {!a.editing && (
            <>
              <button
                className="btn"
                disabled={!a.cursor}
                onClick={() => a.navigate(a.cursor - 1)}
              >
                Undo
              </button>
              <button
                className="btn"
                disabled={a.cursor === a.san.length}
                onClick={() => a.navigate(a.cursor + 1)}
              >
                Redo
              </button>
            </>
          )}
        </div>
        {a.promotion && (
          <div className="actions">
            Promote to{' '}
            {['q', 'r', 'b', 'n'].map((p) => (
              <button
                className="btn"
                key={p}
                onClick={() => a.move(a.promotion!.from, a.promotion!.to, p)}
              >
                {p.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        <div className="actions">
          {a.san.map((move, i) => (
            <button className="btn" key={i} onClick={() => a.navigate(i + 1)}>
              {move}
            </button>
          ))}
        </div>
      </div>
      <section className="panel">
        <div className="stack">
          {a.editing ? (
            <>
              <h2>Review position</h2>
              <p>
                {scan.sourceLabel ?? 'Starting position'} ·{' '}
                {a.warning
                  ? 'Uncertain scan. Check every square before continuing.'
                  : 'Check the pieces, side to move and castling rights.'}
              </p>
              <label>
                Turn
                <select
                  value={a.metadata.turn}
                  onChange={(e) =>
                    a.edit(
                      a.fen.replace(
                        / [wb] (\S+) \S+ /,
                        ` ${e.target.value} $1 - `,
                      ),
                    )
                  }
                >
                  <option value="w">White</option>
                  <option value="b">Black</option>
                </select>
              </label>
              <label>
                Place on click
                <select value={piece} onChange={(e) => pick(e.target.value)}>
                  <option value="">Select piece</option>
                  <option value="erase">Erase</option>
                  {[
                    'King',
                    'Queen',
                    'Rook',
                    'Bishop',
                    'Knight',
                    'Pawn',
                  ].flatMap((name, i) =>
                    ['White', 'Black'].map((color, j) => (
                      <option
                        key={color + name}
                        value={(j ? 'kqrbnp' : 'KQRBNP')[i]}
                      >
                        {color} {name}
                      </option>
                    )),
                  )}
                </select>
              </label>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fen = String(
                    new FormData(e.currentTarget).get('fen'),
                  ).trim()
                  try {
                    position(fen)
                    a.edit(fen)
                    report('')
                  } catch (e) {
                    report(String(e))
                  }
                }}
              >
                <label>
                  FEN
                  <textarea
                    key={a.fen}
                    name="fen"
                    maxLength={150}
                    rows={3}
                    className="w-full"
                    defaultValue={a.fen}
                  />
                </label>
                <button className="btn">Apply FEN</button>
              </form>
              {(message || a.legality) && (
                <p role="alert">{message || a.legality}</p>
              )}
              <button
                className="solid"
                disabled={!!a.legality}
                data-testid="confirm-position"
                onClick={a.confirm}
              >
                Confirm position & analyze
              </button>
            </>
          ) : (
            <>
              <h2>Stockfish</h2>
              <p>
                {a.terminal
                  ? a.checkmate
                    ? 'Checkmate'
                    : 'Game over'
                  : a.paused
                    ? 'Paused'
                    : a.engine.status}{' '}
                · Depth {a.engine.lines[0]?.depth ?? 0} / {a.config.depth}
              </p>
              <div className="actions">
                <button className="btn" onClick={() => a.pause(!a.paused)}>
                  {a.paused ? 'Resume' : 'Pause'}
                </button>
                <button className="btn" onClick={() => a.edit(a.fen)}>
                  Edit position
                </button>
                <label>
                  Lines
                  <select
                    value={a.config.multiPV}
                    onChange={(e) =>
                      a.configure({ ...a.config, multiPV: +e.target.value })
                    }
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
              </div>
              {a.engine.lines.map((l) => (
                <p key={l.multipv} data-testid={'engine-line-' + l.multipv}>
                  <strong className="text-primary">
                    {l.mate !== undefined
                      ? 'M' + l.mate
                      : (l.scoreCp! / 100).toFixed(2)}
                  </strong>{' '}
                  {l.pvSan.slice(0, 10).join(' ')}
                </p>
              ))}
              <form
                className="actions"
                onSubmit={(e) => {
                  e.preventDefault()
                  const m = String(new FormData(e.currentTarget).get('move'))
                  if (a.move(m.slice(0, 2), m.slice(2, 4), m[4]))
                    e.currentTarget.reset()
                }}
              >
                <input
                  aria-label="Move in UCI notation"
                  name="move"
                  placeholder="e2e4"
                  size={8}
                  required
                  pattern="[a-h][1-8][a-h][1-8][qrbn]?"
                />
                <button className="btn">Play move</button>
              </form>
              {a.error && <p role="alert">{a.error}</p>}
              <Save key={a.fen} fen={a.fen} />
            </>
          )}
        </div>
      </section>
    </div>
  )
}
