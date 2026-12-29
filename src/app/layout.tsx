import './globals.css'

export const metadata = {
  title: 'BoardLens · Sample boards',
  description: 'Inspect the chess diagram samples bundled with BoardLens.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/icon-192.png' },
}
export const viewport = { themeColor: '#f7f8f4' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className="bg-background text-foreground"><body className="font-sans">{children}</body></html>
}
