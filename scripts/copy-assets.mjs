import { createRequire } from 'node:module'
import { realpathSync, readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, basename } from 'node:path'
import assert from 'node:assert/strict'
const hash = data => createHash('sha256').update(data).digest('hex')
const inventory = []
const pkg = name => 'node_modules/' + name
const ort = pkg('onnxruntime-web'), engine = pkg('stockfish'), pdf = pkg('pdfjs-dist'), model = pkg('@scoriiu/fenshot')
function group(name, root, files) {
  assert(files.length)
  const entries = files.sort().map(file => {
    const data = readFileSync(join(root, file))
    assert(data.length > 0, file)
    if (file.endsWith('.wasm')) assert.equal(data.readUInt32LE(0), 0x6d736100, file)
    if (file.endsWith('.onnx')) assert(data.length > 100000 && !data.subarray(0, 80).toString().includes('git-lfs'), file)
    return { file, data, sha256: hash(data) }
  })
  const version = hash(entries.map(e => e.file + e.sha256).join('|')).slice(0, 20)
  const dir = '/' + name + '/' + version + '/'
  rmSync('public/' + name, { recursive: true, force: true })
  for (const { file, data, sha256 } of entries) {
    const url = dir + file, path = 'public' + url
    mkdirSync(join(path, '..'), { recursive: true })
    writeFileSync(path, data)
    assert.equal(hash(readFileSync(path)), sha256)
    inventory.push({ url, sha256, bytes: data.length })
  }
  return dir
}
const candidates = readdirSync(engine + '/bin').filter(s => /^stockfish[-\w.]*-lite-single\.js$/.test(s))
assert.equal(candidates.length, 1, 'Expected exactly one Stockfish lite-single build')
const js = candidates[0], wasm = js.replace(/\.js$/, '.wasm')
assert(readFileSync(engine + '/bin/' + wasm).length < 10_000_000, 'Unexpected engine size')
const ortNames = ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']
const pdfFiles = ['build/pdf.worker.min.mjs']
for (const sub of ['cmaps', 'standard_fonts', 'wasm']) {
  if (existsSync(pdf + '/' + sub)) for (const f of readdirSync(pdf + '/' + sub, { withFileTypes: true }))
    if (f.isFile()) pdfFiles.push(sub + '/' + f.name)
}
const pdfRoot = group('pdfjs', pdf, pdfFiles)
const runtime = {
  model: group('models', model + '/model', ['chess-tiles-v2.onnx']) + 'chess-tiles-v2.onnx',
  ort: group('ort', ort + '/dist', ortNames),
  engine: group('stockfish', engine + '/bin', [js, wasm]) + js,
  pdf: pdfRoot, inventory
}
const notices = [readFileSync('THIRD_PARTY_NOTICES.md', 'utf8')]
const installed = new Map()
function collectDependencies(dir) {
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  if (dir !== process.cwd()) installed.set(dir, manifest)
  const paths = createRequire(file).resolve.paths('dependency').filter(path => path.startsWith(join(process.cwd(), 'node_modules')))
  for (const name of Object.keys({ ...manifest.dependencies, ...manifest.optionalDependencies, ...manifest.peerDependencies })) {
    const base = paths.find(path => existsSync(join(path, name, 'package.json')))
    if (!base) continue
    const target = realpathSync(join(base, name))
    if (!installed.has(target) && target !== process.cwd()) collectDependencies(target)
  }
}
collectDependencies(process.cwd())
for (const [dir, p] of installed) {
  notices.push('## ' + p.name + ' ' + p.version + ' — ' + (p.license || 'REVIEW REQUIRED'))
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isFile() && /^(LICENSE|LICENCE|NOTICE|COPYING|ThirdPartyNotices)(\.|$)/i.test(f.name))
      notices.push(readFileSync(join(dir, basename(f.name)), 'utf8'))
  }
}
mkdirSync('public/licenses', { recursive: true })
writeFileSync('public/licenses/GPL.txt', readFileSync('LICENSE'))
writeFileSync('public/licenses/notices.txt', notices.join('\n\n') + '\n' + JSON.stringify(inventory, null, 2))
writeFileSync('public/runtime.json', JSON.stringify(runtime))
console.table(inventory.filter(i => /onnx|wasm$|\.m?js$/.test(i.url)))
