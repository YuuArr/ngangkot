import type { RouteLine } from '@/lib/types'
import { textOn } from './format'

export default function RouteChip({ route, large = false }: { route: RouteLine; large?: boolean }) {
  return (
    <span className={large ? 'chip lg' : 'chip'} style={{ background: route.colour, color: textOn(route.colour) }}>
      {route.ref}
    </span>
  )
}
