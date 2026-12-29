import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, sep, extname } from 'node:path'
import { once } from 'node:events'
const bundle = await build({
  stdin: { contents: "import {recognize} from './src/lib/recognition.ts';window.scan=recognize", resolveDir: process.cwd() },
  bundle: true, write: false, platform: 'browser', format: 'esm', target: 'es2022'
})
const server = createServer((req, res) => {
  const path = resolve('public', '.' + req.url)
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html'); return res.end('<script type="module" src="/bench.js"></script>') }
  if (req.url === '/bench.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(bundle.outputFiles[0].contents) }
  if (!path.startsWith(resolve('public') + sep) || !existsSync(path)) { res.writeHead(404); return res.end() }
  res.setHeader('Content-Type', ({ '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' })[extname(path)] || 'application/octet-stream')
  res.end(readFileSync(path))
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch()
  const origin = 'http://127.0.0.1:' + server.address().port
  const page = await browser.newPage()
  const blocked = []
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    blocked.push(route.request().url())
    return route.abort()
  })
  await page.goto(origin)
  const cases = JSON.parse(readFileSync('tests/fixtures/scans.json'))
  const results = []
  for (const { file, placement, category } of cases) {
    const bytes = readFileSync('public/samples/' + file).toString('base64')
    const result = await page.evaluate(async bytes => {
      const blob = new Blob([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))], { type: 'image/png' })
      const start = performance.now()
      const scan = await window.scan(blob, () => { })
      return { ms: Math.round(performance.now() - start), placement: scan?.placement ?? null, reliable: scan?.reliable ?? false }
    }, bytes)
    results.push({ file, category, exact: placement === result.placement, ...result })
  }
  console.table(results)
  const times = results.slice(1).map(r => r.ms).sort((a, b) => a - b)
  console.log({
    cold: results[0].ms, median: times[Math.floor(times.length / 2)], p95: times[Math.floor(times.length * .95)],
    reliableErrors: results.filter(r => !r.exact && r.reliable).length, blocked
  })
  if (blocked.length || results.some(r => !r.exact && (r.reliable || r.category === 'negative' || r.category.startsWith('clean')))) process.exitCode = 1
} finally { await browser?.close(); server.close() }
