/** Laporan rute salah dibuka sebagai isu GitHub berisi templat, supaya koreksinya tercatat terbuka. */
export const ISSUES_URL = 'https://github.com/YuuArr/ngangkot/issues/new'

export interface ReportContext {
  /** Nomor trayek, bila laporan tentang satu trayek. */
  ref?: string
  direction?: string
  /** Titik awal dan tujuan, bila laporan tentang hasil cari rute. */
  from?: string
  to?: string
  /** Link halaman yang sedang dilihat. */
  url: string
}

export function reportUrl(c: ReportContext): string {
  const title = c.ref ? `Koreksi trayek ${c.ref}` : `Koreksi hasil cari rute ${c.from ?? ''} ke ${c.to ?? ''}`.trim()
  const about = c.ref
    ? [`Trayek: ${c.ref}`, c.direction ? `Arah: ${c.direction}` : null]
    : [`Dari: ${c.from ?? '-'}`, `Ke: ${c.to ?? '-'}`]
  const body = [
    ...about.filter(Boolean),
    `Halaman: ${c.url}`,
    '',
    'Apa yang tidak sesuai? (misalnya jalan yang sebenarnya tidak dilewati, jalan yang terlewat, atau nama tempat yang salah)',
    '',
    'Kapan terakhir Anda naik trayek ini?',
    '',
  ].join('\n')
  const q = new URLSearchParams({ title, body, labels: 'koreksi-rute' })
  return `${ISSUES_URL}?${q.toString()}`
}
