import type { RouteLine } from '@/lib/types'
import { endpoints, longestDirection, mainStreets } from '@/lib/insights'
import { km } from './format'
import RouteChip from './RouteChip'

interface Props {
  route: RouteLine
  onSelect: (ref: string) => void
}

/** Satu trayek di daftar, disusun seperti papan trayek di kaca depan angkot. */
export default function RouteRow({ route, onSelect }: Props) {
  const ends = endpoints(route.title)
  const via = mainStreets(route.directions[0]).map(s => s.replace(/^Jalan /, 'Jl. '))
  return (
    <button className="row" onClick={() => onSelect(route.ref)}>
      <RouteChip route={route} />
      <span className="row-text">
        {ends ? (
          <b>
            {ends.from} <span className="to">ke</span> {ends.to}
          </b>
        ) : (
          <b>{route.title}</b>
        )}
        {via.length > 0 && <small>lewat {via.join(' dan ')}</small>}
      </span>
      <span className="km">{km(longestDirection(route))} km</span>
    </button>
  )
}
