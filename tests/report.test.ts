import { describe, expect, it } from 'vitest'
import { ISSUES_URL, reportUrl } from '../lib/report'

describe('reportUrl', () => {
  it('opens a GitHub issue about one route with its direction and page', () => {
    const url = new URL(reportUrl({ ref: '09', direction: 'Stasiun Hall → Dago', url: 'https://ngangkot.vercel.app/#09' }))
    expect(`${url.origin}${url.pathname}`).toBe(ISSUES_URL)
    expect(url.searchParams.get('title')).toBe('Koreksi trayek 09')
    expect(url.searchParams.get('body')).toContain('Arah: Stasiun Hall → Dago')
    expect(url.searchParams.get('body')).toContain('https://ngangkot.vercel.app/#09')
  })

  it('describes a trip result by its start and destination', () => {
    const url = new URL(reportUrl({ from: 'Stasiun Bandung', to: 'Gedung Sate', url: 'https://ngangkot.vercel.app/?dari=1' }))
    expect(url.searchParams.get('title')).toBe('Koreksi hasil cari rute Stasiun Bandung ke Gedung Sate')
    expect(url.searchParams.get('body')).toContain('Dari: Stasiun Bandung')
  })
})
