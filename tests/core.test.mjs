import test from 'node:test'
import assert from 'node:assert/strict'
import { viewport, bounds } from '../src/lib/crop-math.ts'
import { schedule } from '../src/lib/sm2.ts'
import { Protocol, parseInfo } from '../src/lib/uci.ts'
import { handoff, restore, safeName } from '../src/lib/handoff.ts'
import { display } from '../src/lib/capture.ts'
for (const rotation of [0, 90, 180, 270]) for (const dpr of [1, 2, 3]) {
  test('Crop round trip at ' + rotation + ' degrees, DPR ' + dpr, () => {
    const map = viewport(1600, 900, { x: 17, y: 24, width: 900, height: 700 }, rotation, 1.3, 10, -40)
    const a = map.screen(100.25, 200.25), b = map.screen(799.8, 699.8)
    assert.deepEqual(map.select(a.x * dpr / dpr, a.y, b.x, b.y), { x: 100, y: 200, width: 700, height: 500 })
    assert.deepEqual(map.select(b.x, b.y, a.x, a.y), map.select(a.x, a.y, b.x, b.y))
  })
}
test('reject empty crops and clamp outside edges', () => {
  assert.throws(() => bounds({ x: 10, y: 10, width: 0, height: 1 }, 20, 20))
  assert.deepEqual(bounds({ x: -10, y: -10, width: 50, height: 50 }, 20, 20), { x: 0, y: 0, width: 20, height: 20 })
})
test('SM-2 intervals, floor and leap day', () => {
  const now = new Date(2024, 1, 28, 11).getTime()
  let state = { easeFactor: 2.5, repetitions: 0, intervalDays: 0, dueAt: now }
  state = schedule(state, 'good', now)
  assert.equal(new Date(state.dueAt).getDate(), 29)
  state = schedule(state, 'good', state.dueAt)
  assert.equal(state.intervalDays, 6)
  state = schedule(state, 'easy', state.dueAt)
  assert.equal(state.intervalDays, 15)
  assert.equal(state.easeFactor, 2.6)
  assert.equal(schedule(state, 'hard').easeFactor, 2.46)
  for (let i = 0; i < 10; i++)state = schedule(state, 'again', state.dueAt)
  assert.equal(state.easeFactor, 1.3)
  assert.equal(state.repetitions, 0)
  assert.equal(state.intervalDays, 1)
})
test('score signs and truncated PV', () => {
  for (const turn of ['b', 'w']) for (const kind of ['cp', 'mate']) for (const value of [-32, 0, 32]) {
    const parsed = parseInfo('info depth 12 multipv 2 score ' + kind + ' ' + value + ' nodes 31 pv a7a8q b3b4 c1', turn, m => {
      if (m === 'b3b4') throw Error('illegal')
      return 'a8=Q'
    })
    assert.equal(parsed[kind === 'cp' ? 'scoreCp' : 'mate'], (turn === 'b' ? -value : value) || 0)
    assert.deepEqual(parsed.pvSan, ['a8=Q'])
    assert.equal(parsed.multipv, 2)
  }
  assert.equal(parseInfo('info depth 2 score cp 2 lowerbound pv a1a2', 'w', String), null)
})
test('protocol drains old search and starts newest only', () => {
  const sent = [], p = new Protocol(s => sent.push(s)), config = { depth: 16, multiPV: 3, arrows: true }
  p.request('A', config)
  p.receive('uciok')
  assert.deepEqual(sent, ['setoption name MultiPV value 3', 'isready'])
  p.receive('readyok')
  assert.equal(p.receive('info depth 12').fen, 'A')
  p.request('B', config); p.request('C', config)
  assert.equal(p.receive('info depth 15'), undefined)
  assert.equal(p.receive('bestmove e2e4'), undefined)
  p.receive('readyok')
  assert.equal(sent.filter(s => s === 'stop').length, 1)
  assert.deepEqual(sent.filter(s => s.startsWith('position')), ['position fen A', 'position fen C'])
  p.request(); p.receive('bestmove e7e5'); p.receive('readyok')
  assert.equal(p.phase, 'ready')
})
test('handoff survives blocked sessionStorage without URL access', () => {
  const data = { fen: 'sample' }
  assert.equal(handoff(data), false)
  assert.equal(restore(), data)
  handoff()
  assert.equal(restore(), undefined)
  assert.equal(safeName('../user\nname'), '_user_name')
})
test('capture stops every track before PNG encoding finishes', async () => {
  let stopped = 0, encode
  const tracks = [1, 2].map(() => ({ readyState: 'live', stop() { stopped++ } }))
  const video = { videoWidth: 1920, videoHeight: 1080, readyState: 2, play: async () => { } }
  const canvas = { getContext: () => ({ translate() { }, rotate() { }, scale() { }, drawImage() { } }), toBlob(cb) { encode = cb } }
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true, value: {
      getDisplayMedia: async () => ({ getTracks: () => tracks, getVideoTracks: () => tracks })
    }
  })
  globalThis.document = { createElement: t => t === 'video' ? video : canvas }
  try {
    const pending = display.capture()
    await new Promise(done => setImmediate(done))
    assert.equal(stopped, 2); assert.equal(video.srcObject, null); assert.equal(canvas.width, 1920)
    encode(new Blob(['result']))
    assert.equal((await pending).size, 6)
  } finally { delete globalThis.document; delete navigator.mediaDevices }
})
