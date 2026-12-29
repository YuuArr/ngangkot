import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/plus-jakarta-sans'
import './globals.css'

const DESCRIPTION =
  'Peta interaktif 38 trayek angkot Kota Bandung dari data OpenStreetMap. Lihat jalur, jalan dan tempat yang dilewati, dan tonton simulasi angkot bergerak.'

export const metadata: Metadata = {
  metadataBase: new URL('https://ngangkot.vercel.app'),
  title: 'Ngangkot: peta dan simulasi trayek angkot Bandung',
  description: DESCRIPTION,
  openGraph: { title: 'Ngangkot', description: DESCRIPTION, url: '/', siteName: 'Ngangkot', locale: 'id_ID', type: 'website' },
  twitter: { card: 'summary_large_image' },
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
