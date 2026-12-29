'use client'
import { useEffect, useMemo, useState } from 'react'
import type { EngineConfig, EngineLine, EnginePort } from './ports.ts'
import { position, sanConverter } from './chess-fen.ts'
import { assets } from './assets.ts'
import { Protocol, moveToken, parseInfo } from './uci.ts'
type Snapshot = Pick<EnginePort, 'status' | 'isRunning' | 'bestMove' | 'lines'>
const idle: Snapshot = { status: 'idle', isRunning: false, lines: [], bestMove: null }
export function engineController(update: (state: Snapshot) => void) {
  let config: EngineConfig = { multiPV: 3, depth: 16, arrows: true }
  let worker: Worker | undefined, protocol: Protocol | undefined, fen = '', epoch = 0, retries = 0
  let timer: ReturnType<typeof setTimeout> | undefined, paint: ReturnType<typeof setTimeout> | undefined
  let lines = new Map<number, EngineLine>(), bestMove: string | null = null
  function emit() {
    clearTimeout(paint); paint = undefined
    const phase = protocol?.phase
    const status = phase === 'sync' || !phase ? 'loading' : phase
    update({ status, isRunning: phase === 'searching', lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv), bestMove })
  }
  function dispose() {
    epoch++
    clearTimeout(timer); clearTimeout(paint); paint = undefined
    worker?.terminate(); worker = protocol = undefined
  }
  function fail() {
    dispose()
    if (fen && retries++ === 0) void boot()
    else update({ ...idle, status: 'error' })
  }
  function watch() {
    clearTimeout(timer)
    if (protocol?.phase !== 'ready' && protocol?.phase !== 'searching') timer = setTimeout(fail, 15000)
  }
  async function boot() {
    const generation = ++epoch
    emit()
    try {
      const urls = await assets()
      if (epoch !== generation || !fen) return
      const w = worker = new Worker(urls.engine)
      const p = protocol = new Protocol(message => w.postMessage(message))
      p.request(fen, config)
      w.onerror = () => { if (epoch === generation) fail() }
      w.onmessage = event => {
        if (epoch !== generation) return
        const line = String(event.data).trim(), before = p.phase
        const active = p.receive(line)
        if (active && line.startsWith('info ') && line.includes(' pv ')) {
          const parsed = parseInfo(line, active.fen.split(' ')[1] === 'b' ? 'b' : 'w', sanConverter(active.fen))
          if (parsed && parsed.multipv <= config.multiPV) {
            lines.set(parsed.multipv, parsed)
            bestMove = lines.get(1)?.pvUci[0] ?? null
            paint ??= setTimeout(emit, 100)
          }
        }
        if (active && line.startsWith('bestmove ')) {
          const token = line.split(' ')[1] ?? ''
          bestMove = moveToken.test(token) ? token : null
        }
        if (before !== p.phase) { watch(); emit() }
      }
      w.postMessage('uci'); watch()
    } catch { if (epoch === generation) fail() }
  }
  function setConfig(options: Partial<EngineConfig>) {
    const next = { ...config, ...options }
    if (!Number.isInteger(next.depth) || next.depth < 1 || next.depth > 99 || !Number.isInteger(next.multiPV) || next.multiPV < 1 || next.multiPV > 5)
      throw Error('Invalid engine settings')
    const restart = config.depth !== next.depth || config.multiPV !== next.multiPV
    config = next
    if (restart && fen) start(fen)
  }
  function stop() {
    fen = ''
    if (protocol) { protocol.request(); watch(); emit() }
    else { dispose(); update(idle) }
  }
  function start(next: string, options?: Partial<EngineConfig>) {
    const game = position(next)
    fen = ''; retries = 0; lines = new Map(); bestMove = null
    if (options) setConfig(options)
    if (game.isGameOver()) { stop(); return }
    fen = next
    if (protocol) { protocol.request(next, config); watch(); emit() }
    else void boot()
  }
  return { start, stop, setConfig, dispose }
}
export function useStockfish(): EnginePort {
  const [state, update] = useState(idle)
  const controller = useMemo(() => engineController(update), [])
  useEffect(() => controller.dispose, [controller])
  return { ...state, ...controller }
}
