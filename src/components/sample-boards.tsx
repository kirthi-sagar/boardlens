'use client'

import Image from 'next/image'
import { Download } from 'lucide-react'
import { useState, useRef } from 'react'
import { Cropper, useLocalScan } from './cropper'
import { ImagePlus, Monitor } from 'lucide-react'

const samples = [
  ['clean-green', 'Classic green'],
  ['clean-brown', 'Walnut'],
  ['book', 'Book print'],
  ['arrow', 'Annotated'],
  ['hatched', 'Hatched'],
  ['negative', 'Negative'],
] as const

export default function SampleBoards() {
  const [[file, label], select] = useState<(typeof samples)[number]>(samples[0])
  const scan = useLocalScan(true),
    input = useRef<HTMLInputElement>(null)
  const open = (file?: File) => {
    if (file) void scan.open(file, file.name)
  }
  return (
    <div
      data-testid="scan-hub"
      className="grid items-center gap-7 md:grid-cols-[1.2fr_1fr] lg:gap-14"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        open(e.dataTransfer.files[0])
      }}
    >
      <Cropper scan={scan} />
      <figure className="rounded-2xl border border-muted/20 bg-panel p-3 shadow-sm">
        <Image
          src={`/samples/${file}.png`}
          alt={`${label} chess diagram`}
          width={704}
          height={704}
          priority
          className="aspect-square w-full rounded-lg object-contain"
        />
        <figcaption className="flex items-center justify-between px-2 pt-3 text-sm font-semibold">
          <span aria-live="polite">{label}</span>
          <a
            className="flex min-h-11 items-center gap-2 text-primary hover:underline"
            href={`/samples/${file}.png`}
            download
          >
            <Download size={16} />
            Download PNG
          </a>
        </figcaption>
      </figure>
      <section aria-label="Diagram selector">
        <h1 className="lg:text-4xl">Scan a board</h1>
        <input
          hidden
          ref={input}
          data-testid="image-input"
          aria-label="Choose board image"
          type="file"
          accept="image/*"
          onChange={(e) => {
            open(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <button
          className="flex w-full cursor-pointer flex-col items-center rounded-xl border border-dashed border-primary/50 bg-panel py-5 text-primary hover:bg-primary/5"
          onClick={() => input.current?.click()}
        >
          <ImagePlus className="mb-2" />
          <strong>Choose or drop an image</strong>
          <small>Or paste with Ctrl + V</small>
        </button>
        <div className="my-3 flex flex-wrap gap-2">
          <button
            className="solid grow"
            onClick={() =>
              scan.open(
                fetch(`/samples/${file}.png`).then((r) => r.blob()),
                label,
              )
            }
          >
            Scan sample
          </button>
          <button
            className="btn grow"
            onClick={() =>
              scan.captureAvailable
                ? scan.capture()
                : alert('Screen capture is unavailable in this browser.')
            }
          >
            <Monitor size={16} />
            Capture tab
          </button>
        </div>
        <h2 className="mt-5 mb-3 text-base">Sample boards</h2>
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-6">
          {samples.map((sample) => (
            <button
              key={sample[0]}
              aria-pressed={sample[0] === file}
              onClick={() => select(sample)}
              className="group flex cursor-pointer flex-col items-center gap-2 rounded-lg text-sm font-medium text-muted aria-pressed:font-bold aria-pressed:text-primary"
            >
              <Image
                src={`/samples/${sample[0]}.png`}
                width={144}
                height={144}
                alt=""
                className="aspect-square w-full rounded-lg border-2 border-transparent object-cover p-0.5 group-hover:border-muted/40 group-aria-pressed:border-primary"
              />
              <span className="sr-only">{sample[1]}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
