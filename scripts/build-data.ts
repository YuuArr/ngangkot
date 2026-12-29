/**
 * Mengambil trayek angkot Kota Bandung dari OpenStreetMap dan menulis public/data/angkot.json.
 *
 *   npm run data
 *   OVERPASS_URL=https://overpass.kumi.systems/api/interpreter npm run data
 *   npm run data -- --cached     (pakai jawaban Overpass terakhir di .cache/osm, tanpa internet)
 *
 * Node di balik proxy perlu NODE_USE_ENV_PROXY=1 agar fetch memakai HTTPS_PROXY.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { attachComparison, parseComparison } from '../lib/comparison'
import { buildData, isCityAngkot, type OsmElement } from '../lib/osm'

const OVERPASS_URL = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter'
const BBOX = '-7.00,107.50,-6.83,107.76' // selatan, barat, utara, timur
const OUT = new URL('../public/data/angkot.json', import.meta.url)
const CACHE = new URL('../.cache/osm/', import.meta.url)
const CACHED = process.argv.includes('--cached')
const COMPARISON = new URL('../data/sumber-lain.json', import.meta.url)

/** Mengambil dari Overpass dan menyimpan jawabannya, atau membaca simpanan bila --cached. */
async function cachedOverpass(name: string, query: string): Promise<OsmElement[]> {
  const file = new URL(`${name}.json`, CACHE)
  if (CACHED) {
    const json = JSON.parse(await readFile(file, 'utf8')) as { elements: OsmElement[] }
    return json.elements
  }
  const elements = await overpass(query)
  await mkdir(CACHE, { recursive: true })
  await writeFile(file, JSON.stringify({ elements }))
  return elements
}

const RETRY_STATUS = new Set([429, 502, 503, 504])
/** Relasi per permintaan; permintaan besar sering ditolak server Overpass dengan 504. */
const CHUNK = 15

/** Menjalankan kueri per kelompok id lalu menggabungkan hasilnya tanpa duplikat. */
async function cachedChunks(name: string, ids: number[], query: (ids: number[]) => string): Promise<OsmElement[]> {
  const file = new URL(`${name}.json`, CACHE)
  if (CACHED) return (JSON.parse(await readFile(file, 'utf8')) as { elements: OsmElement[] }).elements
  const seen = new Map<string, OsmElement>()
  for (let i = 0; i < ids.length; i += CHUNK) {
    const part = ids.slice(i, i + CHUNK)
    console.log(`  ${name}: relasi ${i + 1}–${i + part.length} dari ${ids.length}`)
    for (const el of await overpass(query(part))) seen.set(`${el.type}/${el.id}`, el)
  }
  const elements = [...seen.values()]
  await mkdir(CACHE, { recursive: true })
  await writeFile(file, JSON.stringify({ elements }))
  return elements
}

async function overpass(query: string, attempt = 1): Promise<OsmElement[]> {
  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'angkot-bandung-data-builder' },
    body: new URLSearchParams({ data: query }),
  })
  if (RETRY_STATUS.has(res.status) && attempt < 5) {
    const wait = attempt * 20_000
    console.warn(`Overpass menjawab ${res.status}, coba lagi dalam ${wait / 1000} detik…`)
    await new Promise(r => setTimeout(r, wait))
    return overpass(query, attempt + 1)
  }
  if (!res.ok) throw new Error(`Overpass gagal: HTTP ${res.status} ${await res.text().then(t => t.slice(0, 200))}`)
  const json = (await res.json()) as { elements?: OsmElement[] }
  if (!Array.isArray(json.elements)) throw new Error('Jawaban Overpass tidak berisi "elements"')
  return json.elements
}

async function main() {
  console.log(CACHED ? 'Sumber: simpanan .cache/osm' : `Sumber: ${OVERPASS_URL}`)
  const list = await cachedOverpass('relations', `[out:json][timeout:90];relation["type"="route"]["route"~"^(bus|share_taxi|minibus)$"](${BBOX});out tags;`)
  const ids = list.filter(e => isCityAngkot(e.tags)).map(e => e.id)
  if (ids.length === 0) throw new Error('Tidak ada relasi angkot ditemukan')
  console.log(`${ids.length} relasi angkot kota`)

  const relations = await cachedChunks('geometry', ids, part => `[out:json][timeout:170];relation(id:${part.join(',')});out geom;`)
  const wayTags = await cachedChunks('ways', ids, part => `[out:json][timeout:170];relation(id:${part.join(',')});way(r);out tags;`)
  const poiFilters = [
    'nwr["railway"="station"]["name"]',
    'nwr["amenity"="bus_station"]["name"]',
    'nwr["amenity"="university"]["name"]',
    'nwr["shop"="mall"]["name"]',
    'nwr["tourism"~"^(attraction|museum)$"]["name"]',
    'nwr["amenity"="marketplace"]["name"]',
    'nwr["leisure"="park"]["name"~"Alun|Taman"]',
  ]
  const pois = await cachedOverpass('pois', `[out:json][timeout:170];(${poiFilters.map(f => `${f}(${BBOX});`).join('')});out center tags;`)

  const comparison = parseComparison(JSON.parse(await readFile(COMPARISON, 'utf8')))
  const data = attachComparison(buildData(relations, wayTags, pois, new Date().toISOString()), comparison)
  await mkdir(new URL('.', OUT), { recursive: true })
  await writeFile(OUT, JSON.stringify(data))
  const broken = data.routes.flatMap(r => r.directions.filter(d => d.gaps > 0).map(d => `${r.ref} ${d.name} (${d.gaps} celah)`))
  console.log(`Selesai: ${data.routes.length} nomor trayek, ${data.routes.reduce((n, r) => n + r.directions.length, 0)} jalur, ${data.pois.length} tempat.`)
  if (broken.length) console.log(`Jalur dengan data terputus:\n  ${broken.join('\n  ')}`)
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
