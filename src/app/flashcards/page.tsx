'use client'
import { useEffect, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { useWorkspace } from '@/components/workspace'
import { answer } from '@/lib/study'
import type { SavedPosition } from '@/lib/ports'
export default function Flashcards() {
  const { db, prefs } = useWorkspace(),
    [cards, set] = useState<SavedPosition[]>(),
    [revealed, reveal] = useState(false),
    [message, report] = useState(''),
    [busy, run] = useState(false)
  useEffect(() => {
    db?.due()
      .then(set)
      .catch(() => report('Could not open review queue.'))
  }, [db])
  const card = cards?.[0]
  function play(move: string) {
    if (!card) return false
    const result = answer(card, move)
    report(
      result.correct
        ? 'Correct!'
        : result.legal
          ? 'Try a different move.'
          : 'Illegal move.',
    )
    if (result.correct) reveal(true)
    return false
  }
  return (
    <>
      <h1>Flashcards</h1>
      {card ? (
        <div className="split">
          <Chessboard
            options={{
              position: card.fen,
              showNotation: prefs.coordinates,
              boardOrientation:
                card.fen.split(' ')[1] === 'b' ? 'black' : 'white',
              allowDragging: !revealed,
              onPieceDrop: ({ sourceSquare, targetSquare }) =>
                play(sourceSquare + targetSquare),
            }}
          />
          <section className="panel">
            <div className="stack">
              <p>
                {cards?.length} due ·{' '}
                {card.fen.split(' ')[1] === 'b' ? 'Black' : 'White'} to move
              </p>
              <h2>{card.title}</h2>
              {!revealed ? (
                <>
                  <form
                    className="actions"
                    onSubmit={(e) => {
                      e.preventDefault()
                      play(String(new FormData(e.currentTarget).get('attempt')))
                    }}
                  >
                    <input
                      aria-label="Move"
                      name="attempt"
                      placeholder="Enter a move"
                      required
                    />
                    <button className="btn">Check</button>
                  </form>
                  <button
                    className="solid"
                    data-testid="reveal"
                    onClick={() => reveal(true)}
                  >
                    Reveal solution
                  </button>
                </>
              ) : (
                <>
                  <strong>{card.solutionSan || card.solutionUci}</strong>
                  <p>{card.notes}</p>
                  <div className="actions">
                    {(['again', 'hard', 'good', 'easy'] as const).map((r) => (
                      <button
                        className="btn capitalize"
                        key={r}
                        disabled={busy}
                        data-testid={'grade-' + r}
                        onClick={async () => {
                          if (!db) return
                          run(true)
                          try {
                            await db.review(card.id, r)
                            set(await db.due())
                            reveal(false)
                            report('')
                          } catch {
                            report('Could not save rating. Try again.')
                          } finally {
                            run(false)
                          }
                        }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {message && <p role="status">{message}</p>}
            </div>
          </section>
        </div>
      ) : cards ? (
        <section className="panel text-center" data-testid="study-complete">
          <h2>No cards due</h2>
          <p className="my-4">
            Add a solution to a position in Analyze to start a review.
          </p>
          <a className="solid" href="/analyze">
            Open analysis
          </a>
        </section>
      ) : (
        <p>{message || 'Loading cards…'}</p>
      )}
    </>
  )
}
