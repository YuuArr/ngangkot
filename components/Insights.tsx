import { useMemo } from 'react'
import { busiestStreets, byLength, totals } from '@/lib/insights'
import type { AngkotData } from '@/lib/types'
import RouteRow from './RouteRow'

interface Props {
  data: AngkotData
  street: string | null
  onStreet: (name: string | null) => void
  onSelect: (ref: string) => void
}

export default function Insights({ data, street, onStreet, onSelect }: Props) {
  const top = useMemo(() => busiestStreets(data.routes), [data])
  const sorted = useMemo(() => byLength(data.routes), [data])
  const t = useMemo(() => totals(data.routes), [data])
  const active = top.find(s => s.name === street)
  const byRef = new Map(data.routes.map(r => [r.ref, r]))
  return (
    <>
      <div className="stats">
        <div className="stat">
          <b>{t.routes}</b>
          <span>nomor trayek</span>
        </div>
        <div className="stat">
          <b>{t.directions}</b>
          <span>jalur & arah</span>
        </div>
        <div className="stat">
          <b>{Math.round(t.lengthM / 1000)}</b>
          <span>km total jalur</span>
        </div>
      </div>
      <h3>Jalan paling banyak dilewati angkot</h3>
      <ol className="rank">
        {top.map((s, i) => (
          <li key={s.name}>
            <button aria-pressed={s.name === street} onClick={() => onStreet(s.name === street ? null : s.name)}>
              <span className="n">{i + 1}</span>
              <span>{s.name}</span>
              <span className="c">{s.refs.length} trayek</span>
            </button>
          </li>
        ))}
      </ol>
      {active ? (
        <>
          <h3>Trayek lewat {active.name}</h3>
          {active.refs.map(ref => byRef.get(ref)!).map(r => <RouteRow key={r.ref} route={r} onSelect={onSelect} />)}
        </>
      ) : (
        <p className="note">Klik nama jalan untuk menyorot trayek yang lewat di sana.</p>
      )}
      <h3>Trayek terpanjang</h3>
      {sorted.slice(0, 3).map(r => <RouteRow key={r.ref} route={r} onSelect={onSelect} />)}
      <h3>Trayek terpendek</h3>
      {sorted.slice(-3).reverse().map(r => <RouteRow key={r.ref} route={r} onSelect={onSelect} />)}
    </>
  )
}
