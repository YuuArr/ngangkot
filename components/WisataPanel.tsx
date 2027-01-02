import type { RouteLine } from '@/lib/types'
import { ACCESS_M, filterWisata, KIND_LABEL, KINDS, nearbyWisata, walkLabel, WISATA, type Access, type Wisata, type WisataKind } from '@/lib/wisata'
import { WALK_DETOUR } from '@/lib/planner'
import RouteChip from './RouteChip'

/** Jalan kaki lebih jauh dari ini disarankan lanjut ojek. */
const OJEK_M = 800

interface Props {
  /** Akses angkot untuk setiap tempat, dihitung sekali dari data trayek. */
  access: Map<string, Access>
  kind: WisataKind | null
  selected: Wisata | null
  onKind: (kind: WisataKind | null) => void
  onSelect: (id: string | null) => void
  onRoute: (ref: string, dir: number) => void
  /** Pindah ke tab Cari rute dengan tempat ini sebagai tujuan. */
  onGo: (place: Wisata) => void
}

/** Ikon garis sederhana untuk setiap jenis tempat, sama dengan desain. */
const ICON: Record<WisataKind, string> = {
  sejarah: 'M3 21h18M5 21V10M19 21V10M3 10l9-6 9 6M9 21v-6h6v6',
  alam: 'M12 21v-7M7 14l5-10 5 10z',
  belanja: 'M5 8h14l-1 13H6zM9 8a3 3 0 0 1 6 0',
  budaya: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3M20 16a3 3 0 1 1-3-3',
  rekreasi: 'M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4',
}

function KindIcon({ kind }: { kind: WisataKind }) {
  return (
    <span className="spot-icon" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICON[kind]} />
      </svg>
    </span>
  )
}

const shortStreet = (name: string | null) => name?.replace(/^Jalan /, 'Jl. ') ?? 'jalan terdekat'

/** Satu baris ringkas: trayek yang lewat dan jarak jalan kakinya. */
function accessLine(a: Access | undefined): string {
  if (!a?.nearest) return 'Belum ada data angkot di sekitar sini'
  if (!a.near.length) return `Angkot terdekat ${a.nearest.route.ref}, jalan kaki ${walkLabel(a.nearest.distM)}`
  return `Trayek ${a.near.slice(0, 4).map(n => n.route.ref).join(', ')}. Jalan kaki ${walkLabel(a.near[0].distM)}`
}

/** Tab Wisata: daftar tempat populer yang bisa dicapai naik angkot, dan detail satu tempat. */
export default function WisataPanel({ access, kind, selected, onKind, onSelect, onRoute, onGo }: Props) {
  if (selected) return <Detail place={selected} access={access.get(selected.id)} onSelect={onSelect} onRoute={onRoute} onGo={onGo} />

  const distance = (w: Wisata) => access.get(w.id)?.nearest?.distM ?? Infinity
  const list = [...filterWisata(WISATA, kind)].sort((a, b) => distance(a) - distance(b))
  return (
    <section className="wisata" aria-labelledby="wisata-title">
      <h2 id="wisata-title">Wisata naik angkot</h2>
      <p className="hint">
        {WISATA.length} tempat yang sering dikunjungi di Kota Bandung. Yang paling dekat jalur angkot ada di atas.
      </p>
      <div className="kinds" role="group" aria-label="Jenis tempat">
        {[null, ...KINDS].map(k => (
          <button key={k ?? 'semua'} aria-pressed={kind === k} onClick={() => onKind(k)}>
            {k ? KIND_LABEL[k] : 'Semua'}
            <span>{filterWisata(WISATA, k).length}</span>
          </button>
        ))}
      </div>
      <ul className="spots">
        {list.map(w => (
          <li key={w.id}>
            <button className="row" onClick={() => onSelect(w.id)}>
              <KindIcon kind={w.kind} />
              <span className="row-text">
                <b>{w.name}</b>
                <small>{accessLine(access.get(w.id))}</small>
              </span>
              <span className="km">{KIND_LABEL[w.kind].split(' ')[0]}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="note">
        Letak tempat dari OpenStreetMap. Trayek dihitung dari data Ngangkot: jalur yang lewat kurang dari {ACCESS_M} m.
      </p>
    </section>
  )
}

interface DetailProps {
  place: Wisata
  access: Access | undefined
  onSelect: (id: string | null) => void
  onRoute: (ref: string, dir: number) => void
  onGo: (place: Wisata) => void
}

function Detail({ place, access, onSelect, onRoute, onGo }: DetailProps) {
  const near = access?.near ?? []
  const nearest = access?.nearest ?? null
  const around = nearbyWisata(WISATA, place).slice(0, 4)
  return (
    <section className="wisata spot" aria-labelledby="spot-title">
      <button className="back" onClick={() => onSelect(null)}>
        Semua wisata
      </button>
      <p className="spot-kind">
        <KindIcon kind={place.kind} />
        {KIND_LABEL[place.kind]}
      </p>
      <h2 id="spot-title">{place.name}</h2>
      <p className="lede">{place.about}</p>

      <h3>Naik angkot ke sini</h3>
      {near.length ? (
        <ul className="nearby-list">
          {near.slice(0, 5).map(n => (
            <li key={n.route.ref}>
              <RouteRowButton route={n.route} onClick={() => onRoute(n.route.ref, n.dir)} text={`Turun di ${shortStreet(n.street)}, jalan kaki ${walkLabel(n.distM)}`} />
            </li>
          ))}
        </ul>
      ) : nearest ? (
        <p className="warn">
          Tidak ada trayek yang lewat kurang dari {ACCESS_M} m. Angkot terdekat {nearest.route.ref} lewat {shortStreet(nearest.street)}, sekitar{' '}
          {walkLabel(nearest.distM)} jalan kaki.{nearest.distM * WALK_DETOUR > OJEK_M ? ' Dari sana lebih nyaman lanjut ojek.' : ''}
        </p>
      ) : null}
      <button className="primary go" onClick={() => onGo(place)}>
        Cari rute ke sini
      </button>
      <p className="note">Jam buka dan harga tiket bisa berubah. Cek situs atau akun resmi pengelola sebelum berangkat.</p>

      {around.length > 0 && (
        <>
          <h3>Dekat dari sini</h3>
          <ul className="nearby-list">
            {around.map(n => (
              <li key={n.place.id}>
                <button className="row" onClick={() => onSelect(n.place.id)}>
                  <KindIcon kind={n.place.kind} />
                  <span className="row-text">
                    <b>{n.place.name}</b>
                    <small>{KIND_LABEL[n.place.kind]}</small>
                  </span>
                  <span className="km">{walkLabel(n.distM)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function RouteRowButton({ route, text, onClick }: { route: RouteLine; text: string; onClick: () => void }) {
  return (
    <button className="row" onClick={onClick}>
      <RouteChip route={route} />
      <span className="row-text">
        <b>{route.title}</b>
        <small>{text}</small>
      </span>
      <span className="km" aria-hidden="true">
        ›
      </span>
    </button>
  )
}
