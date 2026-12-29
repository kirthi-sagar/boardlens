export type Color = 'w' | 'b'
export type Orientation = 'white' | 'black'
export type Square = `${'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`
export type ScanStatus = 'idle' | 'loading-model' | 'scanning' | 'ready' | 'error'
export interface ScanResult {
  fen: string; placement: string; orientation: Orientation; reliable: boolean
  lowConfidenceSquares: Square[] | null; durationMs: number; sourceLabel?: string
}
export interface ScannerPort {
  scan(source: Blob | ImageBitmap, options?: { sourceLabel?: string; signal?: AbortSignal }): Promise<ScanResult | null>
  getStatus(): ScanStatus
  cancel(): void
  dispose(): void
}
export interface EngineConfig { depth: number; multiPV: number; arrows: boolean }
export type EngineLine = {
  multipv: number; depth: number; nodes?: number; nps?: number; pvUci: string[]; pvSan: string[]
} & ({ scoreCp: number; mate?: never } | { mate: number; scoreCp?: never })
export interface EnginePort {
  status: 'idle' | 'loading' | 'ready' | 'searching' | 'stopping' | 'error'
  isRunning: boolean; lines: EngineLine[]; bestMove: string | null
  start(fen: string, options?: Partial<EngineConfig>): void
  stop(): void
  setConfig(options: Partial<EngineConfig>): void
}
export type Sm2Rating = 'again' | 'hard' | 'good' | 'easy'
export interface Schedule {
  easeFactor: number; intervalDays: number; repetitions: number; dueAt: number; lastReviewedAt?: number
}
export interface SavedPosition extends Schedule {
  id: string; title: string; fen: string; folder: string | null; tags: string[]; notes: string
  sourceLabel?: string; thumbnailBlob?: Blob; solutionSan?: string; solutionUci?: string
  createdAt: number; updatedAt: number
}
export interface Folder { id: string; name: string; createdAt: number }
export interface AppSettings {
  theme: 'light' | 'dark' | 'system'; boardTheme: string; orientation: Orientation
  coordinates: boolean; engine: EngineConfig; offlineRequested: boolean
}
export interface LibraryPort {
  organize(ids: string[], tags: string[], folder?: string | null): Promise<SavedPosition[]>
 positions(): Promise<SavedPosition[]>; save(p: SavedPosition): Promise<void>; remove(id: string): Promise<void>
  folders(): Promise<Folder[]>; saveFolder(f: Folder): Promise<void>; removeFolder(id: string): Promise<void>
  due(now?: number): Promise<SavedPosition[]>; review(id: string, rating: Sm2Rating): Promise<void>
  exportJson(): Promise<string>; importJson(data: string, mode: 'merge' | 'replace', confirmed?: boolean): Promise<void>
  exportGames(format: 'pgn' | 'fen', positions: SavedPosition[]): string
}
export interface Rect { x: number; y: number; width: number; height: number }
export interface PdfPort {
  open(file: File, password?: string): Promise<void>; readonly pageCount: number
  render(page: number, thumbnail?: boolean): Promise<HTMLCanvasElement>
  crop(canvas: HTMLCanvasElement, rect: Rect): Promise<Blob>
  cancel(): void; dispose(): Promise<void>
}
export interface CapturePort { available(): boolean; capture(): Promise<Blob> }
export interface VideoPort {
  open(file: File): Promise<void>; seek(seconds: number): Promise<void>
  capture(): Promise<Blob>; dispose(): void
}
export interface OfflinePort {
  status(): Promise<{ ready: boolean; bytes: number; total: number }>
  cache(progress: (count: number, total: number) => void): Promise<void>; clear(): Promise<void>
}
