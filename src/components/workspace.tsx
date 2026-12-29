'use client'
import { createContext, useContext, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  ScanLine,
  FileText,
  Film,
  ChessKnight,
  Library,
  Layers,
  Settings,
  ShieldCheck,
} from 'lucide-react'
import { defaults, openLibrary } from '@/lib/db'
import { registerOffline } from '@/lib/offline'
import type { AppSettings } from '@/lib/ports'

const routes = [
  ['/', 'Scan', ScanLine],
  ['/pdf', 'PDF', FileText],
  ['/video', 'Video', Film],
  ['/analyze', 'Analyze', ChessKnight],
  ['/library', 'Library', Library],
  ['/flashcards', 'Flashcards', Layers],
  ['/settings', 'Settings', Settings],
] as const
export type Store = Awaited<ReturnType<typeof openLibrary>>
const Context = createContext<{
  db?: Store
  prefs: AppSettings
  update: (p: AppSettings) => void
}>({ prefs: defaults, update: () => {} })
export const useWorkspace = () => useContext(Context)
export default function Workspace({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const [db, setDb] = useState<Store>(),
    [prefs, setPrefs] = useState(defaults),
    [error, report] = useState('')
  useEffect(() => {
    let active = true
    const pending = openLibrary(undefined, report)
    pending
      .then(async (store) => {
        const settings = await store.preferences()
        if (active) {
          setPrefs(settings)
          setDb(store)
        }
      })
      .catch(() => report('Could not open the local library.'))
    registerOffline().catch(() => report('Offline mode is unavailable.'))
    return () => {
      active = false
      void pending.then((store) => store.close())
    }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
  }, [prefs.theme])
  function update(next: AppSettings) {
    if (!db) return
    setPrefs(next)
    db.configure(next).catch(() => report('Could not save preferences.'))
  }
  return (
    <Context.Provider value={{ db, prefs, update }}>
      <header className="border-b border-muted/20 bg-panel">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between px-4 lg:px-8">
          <a
            href="/"
            className="flex h-16 items-center gap-2 text-2xl font-bold tracking-tight"
          >
            <ScanLine className="size-8 text-primary" />
            BoardLens
          </a>
          <span className="flex items-center gap-2 text-sm text-muted lg:order-last">
            <ShieldCheck size={18} />
            100% Local
            <span className="hidden sm:inline lg:hidden">· Zero Uploads</span>
          </span>
          <nav
            className="flex w-full justify-between overflow-x-auto lg:w-auto"
            aria-label="Workspace"
          >
            {routes.map(([url, label, Icon]) => (
              <a
                href={url}
                key={url}
                aria-current={path === url ? 'page' : undefined}
                className="flex min-h-12 items-center justify-center gap-1.5 border-b-2 border-transparent px-3 text-sm font-medium text-muted hover:text-primary aria-current-page:border-primary aria-current-page:text-primary max-sm:flex-col max-sm:px-2 max-sm:py-2"
              >
                <Icon size={17} />
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-7 lg:px-8 lg:py-10">
        {error && <p role="alert">{error}</p>}
        {children}
      </main>
    </Context.Provider>
  )
}
