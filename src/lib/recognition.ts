import { assets } from './assets.ts'
import type { ScanResult } from './ports.ts'
async function load() {
  const paths = await assets()
  const ort = await import('onnxruntime-web')
  const wasm = ort.env.wasm
  wasm.wasmPaths = new URL(paths.ort, location.origin).href
  wasm.simd = true
  wasm.numThreads = 1
  const api = await import('@scoriiu/fenshot')
  const recognizer = api.createRecognizer({ modelUrl: paths.model, wasmPaths: wasm.wasmPaths })
  return { api, recognizer }
}
let session: ReturnType<typeof load> | undefined
export async function recognize(source: Blob | ImageBitmap, loaded: () => void): Promise<ScanResult | null> {
  const start = performance.now()
  try {
    const { recognizer, api } = await (session ??= load())
    loaded()
    const result = await recognizer.recognize(source)
    if (!result) return null
    const { placement, orientation } = api.resolveOrientation(result.placement)
    return {
      placement, orientation, fen: api.placementToFen(placement, 'w'), reliable: result.reliable,
      durationMs: Math.round(performance.now() - start), lowConfidenceSquares: null
    }
  } catch (error) { session = undefined; throw error }
}
