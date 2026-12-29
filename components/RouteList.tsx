import { useMemo } from 'react'
import { matchRoute } from '@/lib/insights'
import type { AngkotData } from '@/lib/types'
import RouteRow from './RouteRow'

interface Props {
  data: AngkotData
  query: string
  onQuery: (q: string) => void
  onSelect: (ref: string) => void
}

export default function RouteList({ data, query, onQuery, onSelect }: Props) {
  const poiNames = useMemo(() => data.pois.map(p => p.name), [data])
  const list = data.routes.filter(r => matchRoute(r, query, poiNames))
  return (
    <>
      <input
        className="search"
        type="search"
        placeholder="Cari nomor, jalan, atau tempat (mis. Dago, ITB)"
        aria-label="Cari trayek"
        value={query}
        onChange={e => onQuery(e.target.value)}
      />
      {list.length ? list.map(r => <RouteRow key={r.ref} route={r} onSelect={onSelect} />) : <p className="note">Tidak ada trayek yang cocok.</p>}
      <p className="note">Klik trayek di daftar atau garisnya di peta. Geser peta untuk berpindah, gulir atau cubit untuk memperbesar.</p>
    </>
  )
}
