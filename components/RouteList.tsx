import { useMemo } from 'react'
import { matchRoute } from '@/lib/insights'
import type { AngkotData, LonLat } from '@/lib/types'
import NearMeButton from './NearMeButton'
import RouteRow from './RouteRow'
import Welcome from './Welcome'

/** Tempat yang dikenal banyak orang, untuk contoh pencarian cepat. */
const SUGGESTIONS = ['ITB', 'Dago', 'Stasiun Hall', 'Alun-Alun', 'Paris Van Java', 'Ciroyom', 'Leuwipanjang', 'Gedebage']

interface Props {
  data: AngkotData
  query: string
  onQuery: (q: string) => void
  onSelect: (ref: string) => void
  onPoint: (coord: LonLat) => void
}

export default function RouteList({ data, query, onQuery, onSelect, onPoint }: Props) {
  const poiNames = useMemo(() => data.pois.map(p => p.name), [data])
  const list = data.routes.filter(r => matchRoute(r, query, poiNames))
  const q = query.trim()
  return (
    <>
      <Welcome routes={data.routes.length} />
      <NearMeButton onPoint={onPoint} />
      <label className="search">
        <span className="sr-only">Cari trayek</span>
        <input type="search" placeholder="Cari tempat atau jalan, mis. ITB" value={query} onChange={e => onQuery(e.target.value)} />
      </label>
      <div className="suggest" role="group" aria-label="Contoh tempat">
        {SUGGESTIONS.map(s => (
          <button key={s} aria-pressed={q.toLowerCase() === s.toLowerCase()} onClick={() => onQuery(q.toLowerCase() === s.toLowerCase() ? '' : s)}>
            {s}
          </button>
        ))}
      </div>
      <p className="count" aria-live="polite">
        {q ? `${list.length} trayek lewat "${q}"` : `${list.length} trayek, urut nomor`}
      </p>
      {list.length ? (
        list.map(r => <RouteRow key={r.ref} route={r} onSelect={onSelect} />)
      ) : (
        <div className="empty">
          <p>Belum ada trayek yang lewat &ldquo;{q}&rdquo;.</p>
          <p>Coba nama jalan (Cihampelas), kawasan (Antapani) atau tempat terkenal (Gedung Sate).</p>
          <button onClick={() => onQuery('')}>Tampilkan semua trayek</button>
        </div>
      )}
    </>
  )
}
