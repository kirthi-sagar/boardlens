import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
test('pack verifies, serves offline, rejects corruption and clears only app data', async () => {
  const files = new Map([['/', 'index'], ['/analyze', 'studio'], ['/models/v/file.onnx', 'model']])
  const manifest = {
    version: '__BUILD__', items: Array.from(files, ([url, text]) => ({
      url, bytes: text.length, hash: createHash('sha256').update(text).digest('hex')
    }))
  }
  files.set('/offline.json', JSON.stringify(manifest))
  const store = new Map(), other = new Map([['other-app', {}]])
  const cache = { match: async key => store.get(key)?.clone(), put: async (key, r) => store.set(key, r.clone()), delete: async key => store.delete(key) }
  const caches = {
    open: async name => { other.set(name, cache); return cache }, keys: async () => [...other.keys()], delete: async name => {
      if (other.get(name) === cache) store.clear()
      other.delete(name)
    }
  }
  let offline = false
  const listeners = {}
  const location = new URL('https://example.invalid/')
  const context = {
    caches, crypto, Response, URL, location, self: { addEventListener: (key, fn) => listeners[key] = fn },
    fetch: async url => { if (offline) throw Error('Offline'); return new Response(files.get(url)) }
  }
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), context)
  async function message(data) {
    let final, work
    listeners.message({ data, ports: [{ postMessage: r => final = r }], waitUntil: p => work = p })
    await work
    return final
  }
  assert.equal((await message('status')).ready, false)
  assert.equal((await message('cache')).ready, true)
  offline = true
  assert.equal((await message('status')).ready, true)
  for (const item of manifest.items) {
    let result
    listeners.fetch({ request: { url: location.origin + item.url, method: 'GET' }, respondWith: p => result = p })
    assert.equal(await (await result).text(), files.get(item.url))
  }
  offline = false
  await message('clear')
  assert.equal(other.has('other-app'), true)
  assert.equal(store.size, 0)
  files.set('/models/v/file.onnx', 'incorrect')
  assert.match((await message('cache')).error, /Version mismatch/)
  assert.equal((await message('status')).ready, false)
})
