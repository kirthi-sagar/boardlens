import type { ScanResult } from './ports.ts'
const key = 'boardlens.analysis'
let current: ScanResult | undefined
export function handoff(result?: ScanResult) {
  current = result
  try {
    sessionStorage.removeItem(key)
    if (result) sessionStorage.setItem(key, JSON.stringify(result))
    return true
  } catch { return false }
}
export function restore(): ScanResult | undefined {
  if (current) return current
  try {
    const item = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (!item || typeof item.fen !== 'string' || item.fen.length > 150 || item.placement !== item.fen.split(' ')[0] ||
      !['white', 'black'].includes(item.orientation) || typeof item.reliable !== 'boolean' ||
      !Number.isFinite(item.durationMs) || !(item.lowConfidenceSquares === null ||
        (Array.isArray(item.lowConfidenceSquares) && item.lowConfidenceSquares.every((s: unknown) => typeof s === 'string' && /^[a-h][1-8]$/.test(s)))) ||
      (item.sourceLabel !== undefined && typeof item.sourceLabel !== 'string')) return
    return item
  } catch { return }
}
export function safeName(name: string) {
  return name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]/g, '_').replace(/^\.+/, '').trim().slice(0, 120) || 'boardlens'
}
