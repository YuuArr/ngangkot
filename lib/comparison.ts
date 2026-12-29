import type { AngkotData, FieldNote, RouteLine, SourceInfo, StreetCheck } from './types'

/** Bentuk berkas data/sumber-lain.json. */
export interface ComparisonDoc {
  sumber: Record<string, { nama: string; url: string; tanggal?: string; diakses?: string }>
  trayek: Record<
    string,
    {
      namaLapangan?: string[]
      catatan?: { teks: string; sumber: string }[]
      cekJalan?: { arah: string; cocok: number; jumlah: number; tidakAda: string[] }[]
    }
  >
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Memeriksa bentuk berkas pembanding agar kesalahan ketik langsung ketahuan saat membangun data. */
export function parseComparison(raw: unknown): ComparisonDoc {
  if (!isRecord(raw) || !isRecord(raw.sumber) || !isRecord(raw.trayek)) throw new Error('sumber-lain.json harus berisi "sumber" dan "trayek"')
  const sources = raw.sumber as ComparisonDoc['sumber']
  for (const [id, s] of Object.entries(sources)) {
    if (!isRecord(s) || typeof s.nama !== 'string' || typeof s.url !== 'string') throw new Error(`Sumber "${id}" tidak lengkap`)
  }
  for (const [ref, t] of Object.entries(raw.trayek)) {
    if (!isRecord(t)) throw new Error(`Trayek ${ref} tidak valid`)
    for (const n of (t.catatan as { sumber?: unknown }[] | undefined) ?? []) {
      if (typeof n.sumber !== 'string' || !(n.sumber in sources)) throw new Error(`Catatan trayek ${ref} memakai sumber yang tidak dikenal`)
    }
  }
  return raw as unknown as ComparisonDoc
}

/** Menempelkan nama lapangan, catatan dan hasil cek jalan ke trayek yang nomornya cocok. */
export function attachComparison(data: AngkotData, doc: ComparisonDoc): AngkotData {
  const sources: Record<string, SourceInfo> = Object.fromEntries(
    Object.entries(doc.sumber).map(([id, s]) => [id, { name: s.nama, url: s.url, date: s.tanggal ?? s.diakses ?? '' }]),
  )
  const routes = data.routes.map((route): RouteLine => {
    const t = doc.trayek[route.ref]
    if (!t) return route
    const notes: FieldNote[] | undefined = t.catatan?.map(c => ({ text: c.teks, source: c.sumber }))
    const checks: StreetCheck[] | undefined = t.cekJalan?.map(c => ({ label: c.arah, matched: c.cocok, total: c.jumlah, missing: c.tidakAda }))
    return { ...route, knownAs: t.namaLapangan, notes, checks }
  })
  const unknown = Object.keys(doc.trayek).filter(ref => !data.routes.some(r => r.ref === ref))
  if (unknown.length) throw new Error(`Trayek di sumber-lain.json tidak ada di data OSM: ${unknown.join(', ')}`)
  return { ...data, routes, sources }
}
