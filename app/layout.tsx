import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/geist'
import './globals.css'

/** Tema tersimpan dipasang sebelum halaman digambar, supaya tidak berkedip terang lalu gelap. Bawaannya terang. */
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("ngangkot-theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`

const DESCRIPTION =
  'Peta interaktif 38 trayek angkot Kota Bandung dari data OpenStreetMap. Cari angkot dari satu tempat ke tempat lain, lihat jalur, jalan dan tempat yang dilewati.'

export const metadata: Metadata = {
  metadataBase: new URL('https://ngangkot.vercel.app'),
  title: 'Ngangkot: peta trayek dan pencari rute angkot Bandung',
  description: DESCRIPTION,
  openGraph: { title: 'Ngangkot', description: DESCRIPTION, url: '/', siteName: 'Ngangkot', locale: 'id_ID', type: 'website' },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
