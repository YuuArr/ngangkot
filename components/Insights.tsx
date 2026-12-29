import { useMemo } from 'react'
import { busiestStreets, byLength, totals } from '@/lib/insights'
import type { AngkotData } from '@/lib/types'
import RouteRow from './RouteRow'

/** Jarak darat Bandung ke Surabaya, dibulatkan ke atas. */
const SURABAYA_M = 750_000

interface Props {
  data: AngkotData
  street: string | null
  onStreet: (name: string | null) => void
  onSelect: (ref: string) => void
}

export default function Insights({ data, street, onStreet, onSelect }: Props) {
  const top = useMemo(() => busiestStreets(data.routes, 10), [data])
  const sorted = useMemo(() => byLength(data.routes), [data])
  const t = useMemo(() => totals(data.routes), [data])
  const active = top.find(s => s.name === street)
  const byRef = new Map(data.routes.map(r => [r.ref, r]))
  const max = top[0]?.refs.length ?? 1
  return (
    <>
      <p className="lede">
        Kalau semua jalur disambung, panjangnya {Math.round(t.lengthM / 1000).toLocaleString('id-ID')} km
        {t.lengthM > SURABAYA_M ? ', lebih jauh dari perjalanan darat Bandung ke Surabaya.' : '.'}
      </p>

      <h3>Jalan tersibuk</h3>
      <p className="hint">Jumlah trayek yang lewat. Pilih jalan untuk menyorot trayeknya di peta.</p>
      <ol className="rank">
        {top.map(s => (
          <li key={s.name}>
            <button aria-pressed={s.name === street} onClick={() => onStreet(s.name === street ? null : s.name)}>
              <span className="name">{s.name}</span>
              <span className="meter" aria-hidden="true">
                <i style={{ width: `${(s.refs.length / max) * 100}%` }} />
              </span>
              <span className="c">{s.refs.length}</span>
            </button>
          </li>
        ))}
      </ol>
      {active && (
        <>
          <h3>Trayek lewat {active.name}</h3>
          {active.refs.map(ref => byRef.get(ref)!).map(r => <RouteRow key={r.ref} route={r} onSelect={onSelect} />)}
        </>
      )}

      <h3>Trayek terpanjang</h3>
      {sorted.slice(0, 3).map(r => <RouteRow key={r.ref} route={r} onSelect={onSelect} />)}
      <h3>Trayek terpendek</h3>
      {sorted.slice(-3).reverse().map(r => <RouteRow key={r.ref} route={r} onSelect={onSelect} />)}
    </>
  )
}
