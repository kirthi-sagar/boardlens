'use client'
import { safeName } from './handoff.ts'
export function download(text: string, name: string, format: 'pgn' | 'fen' | 'json') {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([text], { type: format === 'json' ? 'application/json' : 'text/plain;charset=utf-8' }))
  a.download = safeName(name) + '.' + format
  a.href = url
  try { a.click() } finally { setTimeout(() => URL.revokeObjectURL(url), 5000) }
}
