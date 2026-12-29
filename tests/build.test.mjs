import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
const root = process.cwd()
const fixture = mkdtempSync(join(tmpdir(), 'boardlens-'))
const put = (file, value) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, value) }
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const run = file => import(pathToFileURL(join(root, 'scripts', file + '.mjs')).href + '?id=' + crypto.randomUUID())
test('asset whitelist, matching engine pair, versioned URLs and offline manifest', async () => {
  process.chdir(fixture)
  try {
    const bin = 'node_modules/stockfish/bin/', ort = 'node_modules/onnxruntime-web/dist/'
    const magic = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0])
    put(bin + 'stockfish-19-lite-single.js', 'engine')
    put(bin + 'stockfish-19-lite-single.wasm', magic)
    put(bin + 'stockfish-19.wasm', 'must never ship')
    put(ort + 'ort-wasm-simd-threaded.wasm', magic)
    put(ort + 'ort-wasm-simd-threaded.mjs', 'ort')
    put('node_modules/@scoriiu/fenshot/model/chess-tiles-v2.onnx', Buffer.alloc(110000))
    put('node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'pdf')
    put('package.json', '{"dependencies":{"stockfish":"19"},"devDependencies":{"tool":"1"}}')
    put('node_modules/stockfish/package.json', '{"name":"stockfish","version":"19","dependencies":{"nested":"1"}}')
    put('node_modules/stockfish/node_modules/nested/package.json', '{"name":"nested","version":"1","license":"MIT"}')
    put('node_modules/stockfish/node_modules/nested/LICENSE', 'nested license text')
    put('node_modules/tool/package.json', '{"name":"tool","version":"1"}')
    put('THIRD_PARTY_NOTICES.md', 'notices'); put('LICENSE', 'license')
    await run('copy-assets')
    const notices = readFileSync('public/licenses/notices.txt', 'utf8')
    assert.match(notices, /## nested 1 — MIT/)
    assert.match(notices, /nested license text/)
    assert.doesNotMatch(notices, /## tool/)
    const first = read('public/runtime.json')
    assert.match(first.engine, /^\/stockfish\/[a-f0-9]{20}\/stockfish-19-lite-single.js$/)
    assert.equal(first.inventory.length, 6)
    put(bin + 'stockfish-19-lite-single.js', 'new engine')
    await run('copy-assets')
    assert.notEqual(read('public/runtime.json').engine, first.engine)
    put(bin + 'stockfish-18-lite-single.js', 'ambiguous')
    await assert.rejects(run('copy-assets'), /exactly one/)
    put('public/sw.js', '__BUILD__')
    for (const route of ['index', 'pdf', 'video', 'library', 'settings', 'flashcards', 'analyze']) put('out/' + route + '.html', route)
    put('out/runtime.json', '{}'); put('out/manifest.webmanifest', '{}')
    put('out/_next/static/chunks/dynamic.js', 'lazy')
    await run('build-offline-manifest')
    const { items, version } = read('out/offline.json')
    assert.equal(items.length, 10)
    assert(items.some(i => i.url === '/'))
    assert.equal(readFileSync('out/sw.js', 'utf8'), version)
  } finally { process.chdir(root); rmSync(fixture, { recursive: true, force: true }) }
})
