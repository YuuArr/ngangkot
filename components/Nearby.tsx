import { NEARBY_M, type NearbyRoute } from '@/lib/nearby'
import RouteChip from './RouteChip'

interface Props {
  routes: NearbyRoute[]
  onSelect: (ref: string, dir: number) => void
  onClose: () => void
}

const roundM = (m: number) => Math.max(10, Math.round(m / 10) * 10)

/** Daftar trayek yang lewat dekat titik yang diklik di peta. */
export default function Nearby({ routes, onSelect, onClose }: Props) {
  return (
    <section className="nearby" aria-labelledby="nearby-title">
      <div className="nearby-head">
        <h2 id="nearby-title">{routes.length ? `${routes.length} angkot lewat sini` : 'Tidak ada angkot lewat sini'}</h2>
        <button className="link" onClick={onClose}>
          Tutup
        </button>
      </div>
      <p className="hint">
        {routes.length
          ? `Trayek yang jalurnya kurang dari ${NEARBY_M} m dari titik yang ditandai di peta, terdekat di atas.`
          : `Tidak ada jalur angkot dalam ${NEARBY_M} m dari titik ini. Coba klik lebih dekat ke jalan besar.`}
      </p>
      {routes.length > 0 && (
        <ul className="nearby-list">
          {routes.map(n => (
            <li key={n.route.ref}>
              <button className="row" onClick={() => onSelect(n.route.ref, n.dir)}>
                <RouteChip route={n.route} />
                <span className="row-text">
                  <b>{n.route.title}</b>
                  <small>lewat {n.street?.replace(/^Jalan /, 'Jl. ') ?? 'jalan terdekat'}</small>
                </span>
                <span className="km">{roundM(n.distM)} m</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
