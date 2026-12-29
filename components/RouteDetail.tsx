import { indexAt } from '@/lib/geo'
import { directionEnds } from '@/lib/insights'
import { travelMinutes } from '@/lib/simulation'
import type { AngkotData, RouteDirection, RouteLine } from '@/lib/types'
import { km, POI_LABEL } from './format'
import RouteChip from './RouteChip'

interface Props {
  data: AngkotData
  route: RouteLine
  dir: number
  /** Jarak angkot simulasi dari awal jalur, dalam meter. */
  progressM: number
  onDir: (i: number) => void
  onBack: () => void
}

const MAX_PLACES = 3

/** Mengelompokkan tempat penting ke jalan tempat angkot berada saat melewatinya. */
function placesByStreet(data: AngkotData, d: RouteDirection): string[][] {
  const groups: string[][] = d.streets.map(() => [])
  for (const p of d.pois) {
    const i = indexAt(d.streets, p.atM)
    const poi = data.pois[p.poi]
    const label = `${poi.name} (${POI_LABEL[poi.kind].toLowerCase()})`
    if (i >= 0 && groups[i].length < MAX_PLACES && !groups[i].includes(label)) groups[i].push(label)
  }
  return groups
}

export default function RouteDetail({ data, route, dir, progressM, onDir, onBack }: Props) {
  const d = route.directions[dir]
  const ends = directionEnds(d.name)
  const current = indexAt(d.streets, progressM)
  const left = Math.max(0, d.lengthM - progressM)
  const places = placesByStreet(data, d)
  return (
    <>
      <button className="back" onClick={onBack}>
        Kembali ke semua trayek
      </button>
      <header className="sign" style={{ ['--route' as string]: route.colour }}>
        <RouteChip route={route} large />
        <h2>{route.title}</h2>
      </header>
      {route.knownAs && <p className="known">Di lapangan disebut {route.knownAs.join(' atau ')}.</p>}

      {route.directions.length > 1 && (
        <div className="dirs" role="group" aria-label="Pilih arah">
          {route.directions.map((x, i) => (
            <button key={x.osmId} aria-pressed={i === dir} onClick={() => onDir(i)}>
              {x.name}
            </button>
          ))}
        </div>
      )}

      {d.gaps > 0 && (
        <p className="warn">
          Garis trayek ini terputus di {d.gaps} titik karena datanya di OpenStreetMap belum lengkap. Bagian yang putus disambung
          garis lurus.
        </p>
      )}

      <dl className="facts">
        <div>
          <dt>Panjang</dt>
          <dd>{km(d.lengthM)} km</dd>
        </div>
        <div>
          <dt>Waktu tempuh</dt>
          <dd>±{travelMinutes(d.lengthM)} menit</dd>
        </div>
        <div>
          <dt>Jalan dilewati</dt>
          <dd>{d.streets.length}</dd>
        </div>
      </dl>

      <section className="player" aria-live="polite" aria-label="Posisi angkot simulasi">
        <p className="now">
          Angkot sedang di <b>{d.streets[current]?.name ?? 'awal jalur'}</b>
        </p>
        <div className="bar" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (progressM / d.lengthM) * 100)}%` }} />
        </div>
        <p className="now">
          {left > 50 ? `${km(left)} km lagi ke ${ends.to}, sekitar ${travelMinutes(left)} menit` : 'Sampai di akhir jalur'}
        </p>
      </section>

      <h3>Rute lengkap</h3>
      <ol className="streets">
        <li className="end">Berangkat dari {ends.from}</li>
        {d.streets.map((s, i) => (
          <li key={`${s.name}-${s.atM}`} className={i === current ? 'on' : i < current ? 'done' : undefined}>
            {s.name}
            {places[i].length > 0 && <small>dekat {places[i].join(', ')}</small>}
          </li>
        ))}
        <li className="end">Sampai di {ends.to}</li>
      </ol>

      {(route.notes?.length || route.checks?.length) && (
        <section aria-labelledby="cek">
          <h3 id="cek">Dibandingkan dengan sumber lain</h3>
          {route.notes?.map(n => (
            <p className="warn" key={n.text}>
              {n.text} <SourceLink data={data} id={n.source} />
            </p>
          ))}
          <div className="compare">
            {route.checks?.map(c => (
              <div className="check" key={c.label}>
                <b>{c.label}</b>: {c.matched} dari {c.total} jalan yang disebut infobdg juga dilewati jalur ini.
                <div className="meter" aria-hidden="true">
                  <i style={{ width: `${(c.matched / c.total) * 100}%` }} />
                </div>
                {c.missing.length > 0 && <small>Tidak ada di jalur ini: {c.missing.join(', ')}.</small>}
              </div>
            ))}
          </div>
          <p className="note">
            Perbedaan bisa berarti rute sudah berubah, salah satu sumber keliru, atau nama jalannya berbeda. Pencocokan nama jalan dilakukan
            otomatis. <SourceLink data={data} id="infobdg" />
          </p>
        </section>
      )}

      <p className="note">
        Waktu tempuh memakai kecepatan rata-rata 20 km/jam, belum termasuk macet dan ngetem. Warna garis mengikuti data
        OpenStreetMap, belum tentu sama dengan warna cat angkotnya.
      </p>
    </>
  )
}

function SourceLink({ data, id }: { data: AngkotData; id: string }) {
  const src = data.sources?.[id]
  if (!src) return null
  return (
    <a href={src.url} target="_blank" rel="noopener noreferrer">
      Sumber: {src.name}
    </a>
  )
}
