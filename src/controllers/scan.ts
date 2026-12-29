'use client'
import { useEffect, useMemo, useState, useRef } from 'react'
import type { Rect, ScanStatus } from '../lib/ports.ts'
import type { Rotation } from '../lib/crop-math.ts'
import { crop, decode, display, listenPaste } from '../lib/capture.ts'
import { createScanner } from '../lib/scanner.ts'
import { handoff, safeName } from '../lib/handoff.ts'
export function useScan(navigate: () => void, acceptPaste = false) {
  const [status, setStatus] = useState<ScanStatus>('idle')
  const scanner = useMemo(() => createScanner(setStatus), [])
  const [error, report] = useState('')
  const [image, setImage] = useState<ImageBitmap>()
  const [label, setLabel] = useState('')
  const [rotation, rotate] = useState<Rotation>(0)
  const [region, select] = useState<Rect>()
  const generation = useRef(0)
  useEffect(() => () => { generation.current++; scanner.dispose() }, [scanner])
  useEffect(() => () => image?.close(), [image])
  function cancel() {
    generation.current++; scanner.cancel(); setImage(undefined); select(undefined); report('')
  }
  async function open(source: Blob | Promise<Blob>, name = 'Image', fullPage = false) {
    cancel()
    const id = generation.current
    try {
      const blob = await source
      if (id !== generation.current) return
      if (fullPage) {
        const result = await scanner.scan(blob, { sourceLabel: safeName(name) })
        if (id !== generation.current) return
        if (!result) { report('No board found. Try cropping a region.'); return }
        handoff(result); navigate(); return
      }
      const next = await decode(blob)
      if (id !== generation.current) { next.close(); return }
      setImage(next); setLabel(safeName(name)); rotate(0)
    } catch (e) { if (id === generation.current) report(String(e)) }
  }
  useEffect(() => { if (acceptPaste) return listenPaste(file => void open(file, file.name)) }, [acceptPaste, scanner])
  async function scan(full = false) {
    if (!image) return
    const id = ++generation.current
    scanner.cancel(); report('')
    try {
      const blob = await crop(image, full ? undefined : region, rotation)
      if (id !== generation.current) return
      const result = await scanner.scan(blob, { sourceLabel: label })
      if (id !== generation.current) return
      if (!result) { report('No chessboard detected. Crop tightly around a flat diagram or set up manually.'); return }
      handoff(result); navigate()
    } catch (e) { if (id === generation.current) report(String(e)) }
  }
  const turn = () => rotate(v => ((v + 90) % 360) as Rotation)
  useEffect(() => {
    if (!image) return
    function shortcut(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,button,select,[contenteditable]')) return
      if (e.key === 'Enter') void scan()
      else if (e.key === 'Escape') cancel()
      else if (e.key.toLowerCase() === 'r') turn()
      else if (region && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        const step = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        select({ ...region, x: Math.max(0, Math.min(image!.width - region.width, region.x + dx)), y: Math.max(0, Math.min(image!.height - region.height, region.y + dy)) })
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  })
  return {
    image, label, error, region, select, status, rotation, turn, cancel, scan, open,
    capture: () => open(display.capture(), 'Screen capture'), captureAvailable: display.available()
  }
}
