export const km = (m: number) => (m / 1000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Luminans relatif warna hex, dipakai untuk memilih teks hitam atau putih di atas warna trayek. */
export function luminance(hex: string): number {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6)
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const textOn = (hex: string) => (luminance(hex) > 0.45 ? '#111' : '#fff')

export const POI_LABEL = { stasiun: 'Stasiun', terminal: 'Terminal', kampus: 'Kampus', mal: 'Mal', pasar: 'Pasar', wisata: 'Wisata', taman: 'Taman' } as const
