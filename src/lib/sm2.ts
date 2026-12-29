import type { Schedule, Sm2Rating } from './ports.ts'
export function schedule(card: Schedule, rating: Sm2Rating, now = Date.now()): Schedule {
  const quality = { again: 1, hard: 3, good: 4, easy: 5 }[rating]
  const repetitions = quality < 3 ? 0 : card.repetitions + 1
  const intervalDays = repetitions <= 1 ? 1 : repetitions === 2 ? 6 : Math.max(1, Math.round(card.intervalDays * card.easeFactor))
  const missed = 5 - quality
  const easeFactor = Math.max(1.3, Math.round((card.easeFactor + .1 - missed * (.08 + missed * .02)) * 100) / 100)
  const due = new Date(now)
  due.setDate(due.getDate() + intervalDays)
  if (!Number.isFinite(due.getTime())) throw Error('Invalid review date')
  return { easeFactor, intervalDays, repetitions, dueAt: due.getTime(), lastReviewedAt: now }
}
