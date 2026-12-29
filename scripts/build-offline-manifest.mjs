import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const sha = data => createHash('sha256').update(data).digest('hex')
const routes = ['/', '/analyze', '/pdf', '/video', '/library', '/flashcards', '/settings']
const items = []
for (const file of readdirSync('out', { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue
  const path = file.parentPath + '/' + file.name
  const url = path.slice(3)
  if (/\.map$|^\/(sw\.js|offline\.json)$/.test(url)) continue
  // Clean URL hosts redirect generated error documents instead of serving their bytes.
  if (url === '/404.html' || url === '/_not-found.html') continue
  const data = readFileSync(path)
  const route = url === '/index.html' ? '/' : url.replace(/\.html$/, '')
  items.push({ url: routes.includes(route) ? route : url, bytes: data.length, hash: sha(data) })
}
for (const route of [...routes, '/runtime.json', '/manifest.webmanifest']) {
  if (!items.some(i => i.url === route)) throw Error('Missing route or asset ' + route)
}
items.sort((a, b) => a.url.localeCompare(b.url))
const version = sha(JSON.stringify(items))
writeFileSync('out/offline.json', JSON.stringify({ version, items }))
writeFileSync('out/sw.js', readFileSync('public/sw.js', 'utf8').replace('__BUILD__', version))
