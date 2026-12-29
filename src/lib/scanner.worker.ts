import { recognize } from './recognition.ts'
self.onmessage = async ({ data }: { data: { id: number; image: ImageBitmap } }) => {
  const { id, image } = data
  try {
    const result = await recognize(image, () => self.postMessage({ id, loaded: true }))
    self.postMessage({ id, result })
  } catch { self.postMessage({ id, fallback: true }) }
  finally { image.close() }
}
