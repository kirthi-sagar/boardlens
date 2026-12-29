import { ScanLine, ShieldCheck } from 'lucide-react'
import SampleBoards from '@/components/sample-boards'

export default function Home() {
  return <>
    <header className="border-b border-muted/20 bg-panel">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-5 md:px-10">
        <div className="flex items-center gap-2 text-2xl font-bold tracking-tight"><ScanLine className="size-8 text-primary"/>BoardLens</div>
        <span className="flex items-center gap-2 text-sm font-medium text-muted"><ShieldCheck size={18}/>100% Local<span className="hidden sm:inline">· Zero Uploads</span></span>
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-14"><SampleBoards /></main>
  </>
}
