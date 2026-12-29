'use client'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import type { PdfPort } from './ports.ts'
import { assets } from './assets.ts'
import { crop } from './capture.ts'
export function localPdf(): PdfPort {
  let doc: PDFDocumentProxy | undefined, loading: PDFDocumentLoadingTask | undefined, generation = 0, revision = 0
  const tasks = new Set<RenderTask>()
  function cancel() { revision++; for (const task of tasks) task.cancel(); tasks.clear() }
  async function dispose() {
    generation++; cancel()
    const previous = doc ?? loading
    doc = loading = undefined
    await previous?.destroy()
  }
  return {
    cancel, dispose, crop, get pageCount() { return doc?.numPages ?? 0 },
    async open(file, password) {
      const cleanup = dispose(), job = generation
      await cleanup
      const [pdf, { pdf: base }, data] = await Promise.all([import('pdfjs-dist'), assets(), file.arrayBuffer()])
      if (job !== generation) return
      pdf.GlobalWorkerOptions.workerSrc = base + 'build/pdf.worker.min.mjs'
      const local = new URL(base, location.origin).href
      loading = pdf.getDocument({
        data, password, cMapUrl: local + 'cmaps/', cMapPacked: true,
        standardFontDataUrl: local + 'standard_fonts/', wasmUrl: local + 'wasm/', isEvalSupported: false
      })
      const opened = await loading.promise
      if (job === generation) doc = opened
      else await opened.destroy()
    },
    async render(number, thumbnail = false) {
      if (!doc) throw Error('Open a PDF first')
      const request = revision
      const page = await doc.getPage(number)
      if (request !== revision) throw new DOMException('Cancelled', 'AbortError')
      const { width, height } = page.getViewport({ scale: 1 })
      const scale = Math.min(thumbnail ? .35 : 2.5, 8192 / Math.max(width, height), Math.sqrt((thumbnail ? 200000 : 12000000) / (width * height)))
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height)
      const task = page.render({ canvas, viewport })
      tasks.add(task)
      try { await task.promise; return canvas }
      catch (e) { canvas.width = canvas.height = 0; throw e }
      finally { tasks.delete(task); page.cleanup() }
    }
  }
}
