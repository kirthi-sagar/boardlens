import './globals.css'
import Workspace from '@/components/workspace'

export const metadata = {
  title: 'BoardLens · Offline chess scanner',
  description: 'Scan chess diagrams from images, PDFs and video, analyze with Stockfish and study flashcards on your device.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/icon-192.png' },
}
export const viewport = { themeColor: '#f7f8f4' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="bg-background text-foreground">
      <body className="font-sans">
        <Workspace>{children}</Workspace>
      </body>
    </html>
  )
}
