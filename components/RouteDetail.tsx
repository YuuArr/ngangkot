import { indexAt } from '@/lib/geo'
import { travelMinutes } from '@/lib/simulation'
import type { AngkotData, RouteLine } from '@/lib/types'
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

export default function RouteDetail({ data, route, dir, progressM, onDir, onBack }: Props) {
  const d = route.directions[dir]
  const current = indexAt(d.streets, progressM)
  const left = Math.max(0, d.lengthM - progressM)
  return (
    <>
      <button className="back" onClick={onBack}>
        ← Semua trayek
      </button>
      <div className="dhead">
        <RouteChip route={route} large />
        <h2>{route.title}</h2>
      </div>
      {d.gaps > 0 && (
        <div className="warn">Data jalur ini di OpenStreetMap masih terputus di {d.gaps} titik, jadi garisnya belum sepenuhnya akurat.</div>
      )}
      <div className="dirs" role="group" aria-label="Arah atau varian trayek">
        {route.directions.map((x, i) => (
          <button key={x.osmId} aria-pressed={i === dir} onClick={() => onDir(i)}>
            {x.name}
          </button>
        ))}
      </div>
      <div className="stats">
        <div className="stat">
          <b>{km(d.lengthM)}</b>
          <span>km panjang jalur</span>
        </div>
        <div className="stat">
          <b>±{travelMinutes(d.lengthM)}</b>
          <span>menit tanpa macet</span>
        </div>
        <div className="stat">
          <b>{d.streets.length}</b>
          <span>ruas jalan</span>
        </div>
      </div>
      <div className="player" aria-live="polite">
        <div className="now">
          Angkot sedang lewat<b>{d.streets[current]?.name ?? '—'}</b>
        </div>
        <div className="bar">
          <i style={{ width: `${(progressM / d.lengthM) * 100}%` }} />
        </div>
        <div className="now">
          {km(left)} km lagi · sekitar {travelMinutes(left)} menit
        </div>
      </div>
      <h3>Jalan yang dilewati</h3>
      <ol className="streets">
        {d.streets.map((s, i) => (
          <li key={`${s.name}-${s.atM}`} className={i === current ? 'on' : i < current ? 'done' : ''}>
            {s.name}
          </li>
        ))}
      </ol>
      {d.pois.length > 0 && (
        <>
          <h3>Tempat di sepanjang jalur</h3>
          <div className="places">
            {d.pois.map(p => {
              const poi = data.pois[p.poi]
              return (
                <span key={`${p.poi}-${p.atM}`}>
                  {poi.name} <em>· {POI_LABEL[poi.kind]}</em>
                </span>
              )
            })}
          </div>
        </>
      )}
      <p className="note">
        Waktu tempuh dihitung dengan kecepatan rata-rata 20 km/jam, belum termasuk macet dan ngetem. Warna garis mengikuti tag di
        OpenStreetMap, belum tentu sama dengan warna cat angkotnya.
      </p>
    </>
  )
}
