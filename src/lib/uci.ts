import type { Color, EngineLine, EngineConfig } from './ports.ts'
export const moveToken = /^[a-h][1-8][a-h][1-8][qrbn]?$/
export function parseInfo(line: string, turn: Color, convert: (uci: string) => string): EngineLine | null {
  const t = line.trim().split(/\s+/)
  const value = (key: string) => t[t.indexOf(key) + 1]
  const score = t.indexOf('score'), pv = t.indexOf('pv')
  if (t[0] !== 'info' || t[1] === 'string' || score < 0 || pv < 0 || t.includes('upperbound') || t.includes('lowerbound')) return null
  const raw = Number(t[score + 2]), depth = Number(value('depth')), multipv = t.includes('multipv') ? Number(value('multipv')) : 1
  if (!Number.isInteger(raw) || !Number.isInteger(depth) || !Number.isInteger(multipv) || multipv < 1) return null
  const n = (turn === 'b' ? -raw : raw) || 0
  const kind = t[score + 1]
  if (kind !== 'cp' && kind !== 'mate') return null
  const pvUci: string[] = [], pvSan: string[] = []
  for (const move of t.slice(pv + 1)) {
    if (!moveToken.test(move)) break
    try { pvSan.push(convert(move)); pvUci.push(move) } catch { break }
  }
  if (!pvUci.length) return null
  return {
    depth, multipv, pvSan, pvUci, nodes: Number(value('nodes')) || undefined, nps: Number(value('nps')) || undefined,
    ...(kind === 'cp' ? { scoreCp: n } : { mate: n })
  }
}
export type Search = { fen: string; config: EngineConfig; id: number }
export class Protocol {
  phase: 'loading' | 'sync' | 'ready' | 'searching' | 'stopping' = 'loading'
  active?: Search
  pending?: Search
  serial = 0
  send: (message: string) => void
  constructor(send: (message: string) => void) { this.send = send }
  request(fen?: string, config?: EngineConfig) {
    const id = ++this.serial
    this.pending = fen && config ? { fen, config, id } : undefined
    if (this.phase === 'searching') {
      this.phase = 'stopping'
      this.send('stop')
    } else if (this.phase === 'ready' && this.pending) this.sync()
  }
  private sync() {
    this.phase = 'sync'
    this.active = this.pending
    if (this.active) this.send('setoption name MultiPV value ' + this.active.config.multiPV)
    this.send('isready')
  }
  receive(line: string) {
    if (line === 'uciok' && this.phase === 'loading') this.sync()
    else if (line === 'readyok' && this.phase === 'sync') {
      if (this.pending?.id !== this.active?.id) this.sync()
      else if (this.active) {
        this.pending = undefined
        this.phase = 'searching'
        this.send('position fen ' + this.active.fen)
        this.send('go depth ' + this.active.config.depth)
      } else this.phase = 'ready'
    } else if (line.startsWith('bestmove ') && this.phase === 'stopping') {
      this.active = undefined
      this.sync()
    } else if (this.phase === 'searching' && this.active?.id === this.serial) {
      if (line.startsWith('bestmove ')) this.phase = 'ready'
      return this.active
    }
  }
}
