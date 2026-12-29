import type { RouteLine } from '@/lib/types'
import { longestDirection } from '@/lib/insights'
import { km } from './format'
import RouteChip from './RouteChip'

export default function RouteRow({ route, onSelect }: { route: RouteLine; onSelect: (ref: string) => void }) {
  return (
    <button className="row" onClick={() => onSelect(route.ref)}>
      <RouteChip route={route} />
      <span>
        <b>{route.title}</b>
        <small>{route.directions.length} jalur</small>
      </span>
      <span className="km">{km(longestDirection(route))} km</span>
    </button>
  )
}
