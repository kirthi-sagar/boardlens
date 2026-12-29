// Loopback-only static fixture server for Playwright. Never deployed.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
const root = resolve('out')
const mime = {
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain'
}
createServer((req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const path = resolve(root, '.' + (url === '/' ? '/index.html' : extname(url) || url.lastIndexOf('/') > 0 ? url : url + '.html'))
    if (!path.startsWith(root + sep) || req.method !== 'GET') throw Error()
    const body = readFileSync(path)
    res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' })
    res.end(body)
  } catch { res.writeHead(404); res.end() }
}).listen(4173, '127.0.0.1')
