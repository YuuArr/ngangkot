import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ngangkot: angkot Bandung',
    short_name: 'Ngangkot',
    description: 'Cari angkot dari satu tempat ke tempat lain di Kota Bandung, lengkap dengan tempat turun dan perkiraan ongkos.',
    start_url: '/',
    display: 'standalone',
    lang: 'id',
    background_color: '#ffffff',
    theme_color: '#0f3d33',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
