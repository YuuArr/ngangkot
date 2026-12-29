'use client'

import { useState } from 'react'
import { insideBbox, type Place } from '@/lib/geocode'
import type { Leg, Trip } from '@/lib/planner'
import type { AngkotData } from '@/lib/types'
import { km } from './format'
import PlaceField from './PlaceField'
import RouteChip from './RouteChip'

interface Props {
  data: AngkotData
  from: Place | null
  to: Place | null
  trips: Trip[] | null
  chosen: number
  onFrom: (p: Place | null) => void
  onTo: (p: Place | null) => void
  onChoose: (i: number) => void
  onRoute: (ref: string, dir: number) => void
}

const GPS_TIMEOUT_MS = 15_000
const minutes = (s: number) => Math.max(1, Math.round(s / 60))
const meters = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${km(m)} km`)

const GPS_ERRORS: Record<number, string> = {
  1: 'Izin lokasi ditolak. Izinkan lokasi di pengaturan peramban, atau ketik titik awal.',
  2: 'Lokasi tidak bisa ditentukan. Coba di tempat terbuka, atau ketik titik awal.',
  3: 'Lokasi terlalu lama didapat. Coba lagi, atau ketik titik awal.',
}

function tripTitle(t: Trip): string {
  if (t.refs.length === 0) return 'Jalan kaki saja'
  return t.refs.map((r, i) => (i === 0 ? `Naik ${r}` : `lalu ${r}`)).join(', ')
}

function LegStep({ leg, next, to, onRoute }: { leg: Leg; next: Leg | undefined; to: Place; onRoute: Props['onRoute'] }) {
  if (leg.kind === 'walk') {
    const target = next?.kind === 'ride' ? `tempat naik di ${next.boardStreet ?? 'jalur angkot'}` : to.name
    return (
      <li className="walk">
        Jalan kaki ±{meters(leg.meters)} ke {target}
        <small>sekitar {minutes(leg.seconds)} menit</small>
      </li>
    )
  }
  return (
    <li className="ride">
      <button className="chiplink" onClick={() => onRoute(leg.route.ref, leg.dir)} aria-label={`Lihat trayek ${leg.route.ref}`}>
        <RouteChip route={leg.route} />
      </button>
      <span>
        Naik angkot arah <b>{leg.direction.name}</b>, turun di {leg.alightStreet ?? 'titik yang ditandai di peta'}
        <small>
          {km(leg.meters)} km, sekitar {minutes(leg.seconds)} menit termasuk menunggu
        </small>
      </span>
    </li>
  )
}

export default function TripPlanner({ data, from, to, trips, chosen, onFrom, onTo, onChoose, onRoute }: Props) {
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setGpsError('Peramban ini tidak bisa membaca lokasi. Ketik titik awal.')
      return
    }
    setLocating(true)
    setGpsError(null)
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLocating(false)
        const coord: [number, number] = [pos.coords.longitude, pos.coords.latitude]
        if (!insideBbox(coord)) {
          setGpsError('Lokasi Anda di luar Bandung. Ketik titik awal untuk mencoba, misalnya Stasiun Bandung.')
          return
        }
        onFrom({ name: 'Lokasi saya', detail: `akurasi ±${Math.round(pos.coords.accuracy)} m`, coord })
      },
      err => {
        setLocating(false)
        setGpsError(GPS_ERRORS[err.code] ?? 'Lokasi tidak bisa dibaca. Ketik titik awal.')
      },
      { enableHighAccuracy: true, timeout: GPS_TIMEOUT_MS, maximumAge: 60_000 },
    )
  }

  const trip = trips?.[chosen]
  const usedRoutes = trip ? data.routes.filter(r => trip.refs.includes(r.ref) && (r.notes?.length || r.knownAs?.length)) : []

  return (
    <div className="planner">
      <h2>Mau ke mana?</h2>
      <p className="lede">Pilih titik awal dan tujuan. Ngangkot mencarikan angkot yang lewat, termasuk tempat pindah angkot bila perlu.</p>

      <PlaceField label="Dari" placeholder="Ketik tempat, mis. Stasiun Bandung" value={from} pois={data.pois} onChange={onFrom} />
      {!from && (
        <button className="gps" onClick={locate} disabled={locating}>
          {locating ? 'Mencari lokasi…' : 'Pakai lokasi saya'}
        </button>
      )}
      {gpsError && !from && <p className="warn">{gpsError}</p>}
      <PlaceField label="Ke" placeholder="Ketik tujuan, mis. Gedung Sate" value={to} pois={data.pois} onChange={onTo} />

      {from && to && trips && trips.length === 0 && (
        <p className="warn">
          Tidak ada angkot dalam jarak 1 km dari titik awal atau tujuan, atau perlu lebih dari dua kali pindah angkot. Coba titik yang lebih dekat
          ke jalan besar.
        </p>
      )}

      {trips && trips.length > 0 && to && (
        <>
          <ul className="trips" aria-label="Pilihan perjalanan">
            {trips.map((t, i) => (
              <li key={t.refs.join('>') || 'jalan'}>
                <button aria-pressed={i === chosen} onClick={() => onChoose(i)}>
                  <b>{tripTitle(t)}</b>
                  <span className="time">±{minutes(t.seconds)} menit</span>
                  <small>
                    Jalan kaki {meters(t.walkM)}
                    {t.transfers > 0 ? `, ${t.transfers} kali pindah angkot` : t.refs.length ? ', tanpa pindah angkot' : ''}
                  </small>
                </button>
              </li>
            ))}
          </ul>

          {trip && (
            <section aria-label="Langkah perjalanan">
              <h3>Langkahnya</h3>
              <ol className="legs">
                {trip.legs.map((leg, i) => (
                  <LegStep key={i} leg={leg} next={trip.legs[i + 1]} to={to} onRoute={onRoute} />
                ))}
                <li className="arrive">Sampai di {to.name}</li>
              </ol>
              {usedRoutes.map(r => (
                <p className="note" key={r.ref}>
                  Trayek {r.ref}
                  {r.knownAs?.length ? ` dikenal di lapangan sebagai ${r.knownAs.join(' atau ')}.` : '.'} {r.notes?.map(n => n.text).join(' ')}
                </p>
              ))}
            </section>
          )}

          <p className="note">
            Waktu adalah perkiraan: angkot 20 km/jam, menunggu 5 menit setiap naik, dan jarak jalan kaki dari garis lurus ditambah 30%. Jalur
            angkot mengikuti data OpenStreetMap.
          </p>
        </>
      )}

      <p className="note">
        Lokasi Anda hanya dipakai di perangkat ini. Teks yang Anda ketik dikirim ke layanan pencarian Photon untuk menemukan tempatnya.
      </p>
    </div>
  )
}
