import { test as base, expect } from '@playwright/test'
const test = base.extend<{ audit: void }>({
  audit: [async ({ context, baseURL }, use) => {
    const blocked: string[] = []
    const inspect = (url: string, body: string) => {
      const parsed = new URL(url)
      if (['data:', 'blob:', 'about:'].includes(parsed.protocol)) return true
      if (parsed.origin !== baseURL || parsed.pathname.startsWith('/api/') ||
        /fen=|private-marker|rnbqkbnr/i.test(decodeURIComponent(url + body))) {
        blocked.push(parsed.origin + parsed.pathname)
        return false
      }
      return true
    }
    context.on('request', req => inspect(req.url(), req.postData() ?? ''))
    await context.route('**/*', route => inspect(route.request().url(), route.request().postData() ?? '') ? route.continue() : route.abort())
    context.on('page', page => page.on('websocket', socket => blocked.push(socket.url())))
    await use()
    expect(blocked).toEqual([])
  }, { auto: true }]
})
test('home stays light, responsive and local', async ({ page }) => {
  const requests: string[] = []
  page.on('request', r => requests.push(r.url()))
  await page.goto('/')
  await expect(page.getByTestId('scan-hub')).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(requests.filter(url => /\/(models|stockfish|ort|pdfjs)\/|\.wasm|\.onnx/.test(url))).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
test('scan, review, engine, save and study', async ({ page }) => {
  await page.goto('/')
  const el = (id: string) => page.getByTestId(id)
  await el('image-input').setInputFiles('public/samples/clean-green.png')
  await el('scan-full').click()
  await expect(el('position-editor')).toBeVisible({ timeout: 30000 })
  await el('confirm-position').click()
  await expect(el('engine-line-1')).toBeVisible({ timeout: 30000 })
  await page.reload()
  expect(new URL(page.url()).search).toBe('')
  await expect(el('position-editor')).toBeVisible()
  await el('confirm-position').click()
  await el('save-position').click()
  await el('position-title').fill('private-marker')
  await el('save-confirm').click()
  await expect(page.locator('p[role=status]')).toHaveText('Saved to library.')
  await el('create-card').click()
  await el('solution-uci').fill('f1c4')
  await el('card-confirm').click()
  await expect(page.locator('p[role=status]')).toHaveText('Card ready for review.')
  await page.goto('/flashcards')
  await el('reveal').click()
  await el('grade-good').click()
  await expect(el('study-complete')).toBeVisible()
})
test.describe('offline pack', () => {
  test.use({ serviceWorkers: 'allow' })
  test('all routes reload and execute locally', async ({ context, page }) => {
    await page.goto('/settings')
    await page.getByTestId('cache-pack').click()
    await expect(page.getByTestId('offline-ready')).toBeVisible({ timeout: 60000 })
    await context.setOffline(true)
    for (const path of ['/analyze', '/library', '/pdf', '/video', '/settings', '/flashcards', '/']) {
      const response = await page.goto(path)
      expect(response?.ok()).toBe(true)
    }
    await page.getByTestId('image-input').setInputFiles('public/samples/clean-green.png')
    await page.getByTestId('scan-full').click()
    await page.getByTestId('confirm-position').click({ timeout: 30000 })
    await expect(page.getByTestId('engine-line-1')).toBeVisible({ timeout: 30000 })
  })
})

test('local PDF opens, scans a page and preserves a clean URL', async ({ page }) => {
  await page.goto('/pdf')
  await page.getByTestId('pdf-input').setInputFiles('tests/fixtures/book.pdf')
  await expect(page.getByTestId('pdf-page')).toBeVisible()
  await page.getByTestId('scan-page').click()
  await expect(page.getByTestId('position-editor')).toBeVisible({ timeout: 30000 })
  expect(new URL(page.url()).search).toBe('')
})

test('local video frame enters the shared cropper', async ({ page }) => {
  await page.goto('/video')
  test.skip(!await page.evaluate(() => !!document.createElement('video').canPlayType('video/webm; codecs="vp8"')), 'VP8 unsupported')
  await page.getByTestId('video-input').setInputFiles('tests/fixtures/board.webm')
  await page.getByTestId('capture-frame').click()
  await page.getByTestId('scan-full').click()
  await expect(page.getByTestId('position-editor')).toBeVisible({ timeout: 30000 })
})
