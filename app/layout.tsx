import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/plus-jakarta-sans'
import './globals.css'

export const metadata: Metadata = {
  title: 'Ngangkot: peta dan simulasi trayek angkot Bandung',
  description:
    'Peta interaktif 37 trayek angkot Kota Bandung dari data OpenStreetMap. Lihat jalur, jalan dan tempat yang dilewati, dan tonton simulasi angkot bergerak.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#121417' },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}
