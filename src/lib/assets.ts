export interface Assets { model: string; ort: string; engine: string; pdf: string }
let cached: Promise<Assets> | undefined
export function assets() {
  return cached ??= fetch('/runtime.json', { mode: 'same-origin', redirect: 'error' }).then(async response => {
    if (!response.ok) throw Error('Runtime files unavailable. Check your offline pack.')
    const result: Assets = await response.json()
    for (const [key, dir] of Object.entries({ model: 'models', ort: 'ort', engine: 'stockfish', pdf: 'pdfjs' })) {
      const path = result[key as keyof Assets]
      if (!path.startsWith('/' + dir + '/') || path.includes('..') || path.includes('\\')) throw Error('Invalid runtime manifest')
    }
    return result
  }).catch(e => { cached = undefined; throw e })
}
