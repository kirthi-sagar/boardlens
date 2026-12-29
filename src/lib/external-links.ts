import { position } from './chess-fen.ts'
type Target = 'Lichess' | 'Chess.com' | 'YouTube'
export function share(target: Target, input: string, confirm: (message: string) => boolean = window.confirm.bind(window)) {
  const value = input.trim()
  if (!value || value.length > 256 || /[\u0000-\u001f]/.test(value)) throw Error('Invalid sharing input')
  if (target !== 'YouTube') position(value)
  const base = {
    Lichess: 'https://lichess.org/analysis/standard/',
    'Chess.com': 'https://www.chess.com/analysis?fen=',
    YouTube: 'https://www.youtube.com/results?search_query='
  }[target]
  if (!base || !confirm('Share this ' + (target === 'YouTube' ? 'query' : 'position') + ' with ' + target + '? It will appear in the destination URL and may be stored by the site.\n\n' + value)) return false
  const link = document.createElement('a')
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.href = base + (target === 'Lichess' ? value.split('/').map(s => encodeURIComponent(s.replaceAll(' ', '_'))).join('/') : encodeURIComponent(value))
  link.click()
  return true
}
