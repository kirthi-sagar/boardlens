'use client'

import Image from 'next/image'
import { Download } from 'lucide-react'
import { useState } from 'react'

const samples = [
  ['clean-green', 'Classic green'], ['clean-brown', 'Walnut'], ['book', 'Book print'],
  ['arrow', 'Annotated'], ['hatched', 'Hatched'], ['negative', 'Negative'],
] as const

export default function SampleBoards() {
  const [[file, label], select] = useState<typeof samples[number]>(samples[0])
  return <div className="grid items-center gap-8 md:grid-cols-[1.35fr_1fr] lg:gap-16">
    <figure className="rounded-2xl border border-muted/20 bg-panel p-3 shadow-sm">
      <Image src={`/samples/${file}.png`} alt={`${label} chess diagram`} width={704} height={704} priority className="aspect-square w-full rounded-lg object-contain" />
      <figcaption className="flex items-center justify-between px-2 pt-3 text-sm font-semibold">
        <span aria-live="polite">{label}</span>
        <a className="flex min-h-11 items-center gap-2 text-primary hover:underline" href={`/samples/${file}.png`} download><Download size={16}/>Download PNG</a>
      </figcaption>
    </figure>
    <section aria-label="Diagram selector">
      <h1 className="text-4xl font-bold tracking-tight lg:text-5xl">Sample boards</h1>
      <p className="mt-3 mb-7 leading-relaxed text-muted">Choose a diagram to inspect it up close or download a copy.</p>
      <div className="grid grid-cols-3 gap-x-3 gap-y-5">
        {samples.map(sample => <button key={sample[0]} aria-pressed={sample[0] === file} onClick={() => select(sample)} className="group flex cursor-pointer flex-col items-center gap-2 rounded-lg text-sm font-medium text-muted aria-pressed:font-bold aria-pressed:text-primary">
          <Image src={`/samples/${sample[0]}.png`} width={144} height={144} alt="" className="aspect-square w-full rounded-lg border-2 border-transparent object-cover p-0.5 group-hover:border-muted/40 group-aria-pressed:border-primary"/>
          {sample[1]}
        </button>)}
      </div>
    </section>
  </div>
}
