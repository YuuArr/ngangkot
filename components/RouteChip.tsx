import type { RouteLine } from '@/lib/types'
import { luminance, textOn } from './format'

export default function RouteChip({ route, large = false }: { route: RouteLine; large?: boolean }) {
  return (
    <span className={`chip${large ? ' lg' : ''}${luminance(route.colour) < 0.08 ? ' deep' : ''}`} style={{ background: route.colour, color: textOn(route.colour) }}>
      {route.ref}
    </span>
  )
}
