'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { insideBbox, type Place } from '@/lib/geocode'
import { rideFare, rupiah, tripFare } from '@/lib/fare'
import { landmarkAt, type Landmark } from '@/lib/nearby'
import { reportUrl } from '@/lib/report'
import type { Leg, Trip } from '@/lib/planner'
import type { AngkotData, Poi, RouteLine } from '@/lib/types'
import { km, luminance } from './format'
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
  /** Link ke perjalanan ini, atau null bila titik awal atau tujuan belum dipilih. */
  shareUrl: string | null
  recent: Place[]
  onSwap: () => void
}

const GPS_TIMEOUT_MS = 15_000
const CLOCK_TICK_MS = 60_000
const minutes = (s: number) => Math.max(1, Math.round(s / 60))
const meters = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${km(m)} km`)
const clock = (ms: number) => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

/** Warna trayek yang sangat gelap diganti abu terang di mode gelap supaya garisnya tetap terlihat. */
const lineColour = (r: RouteLine) => (luminance(r.colour) < 0.08 ? 'light-dark(#23272a, #d5dbd8)' : r.colour)
const withColour = (c: string) => ({ ['--c' as string]: c }) as CSSProperties

const SHARE_FEEDBACK_MS = 2500

/** "dekat Pasar Kosambi" untuk titik naik. */
const nearText = (l: Landmark | null) => (l ? `, dekat ${l.name}` : '')
/** Kalimat kapan bilang "kiri" untuk titik turun. */
function alightText(l: Landmark | null, street: string | null): string {
  const place = street ?? 'titik yang ditandai di peta'
  if (!l) return `Turun di ${place}.`
  if (l.distM < 80) return `Bilang "kiri" di depan ${l.name}, ${place}.`
  return l.relation === 'passed'
    ? `Bilang "kiri" sekitar ${Math.round(l.distM / 50) * 50} m setelah lewat ${l.name}, di ${place}.`
    : `Bilang "kiri" sekitar ${Math.round(l.distM / 50) * 50} m sebelum ${l.name}, di ${place}.`
}

const GPS_ERRORS: Record<number, string> = {
  1: 'Izin lokasi ditolak. Izinkan lokasi di pengaturan peramban, atau ketik titik awal.',
  2: 'Lokasi tidak bisa ditentukan. Coba di tempat terbuka, atau ketik titik awal.',
  3: 'Lokasi terlalu lama didapat. Coba lagi, atau ketik titik awal.',
}

function tripLabel(t: Trip): string {
  if (t.refs.length === 0) return 'Jalan kaki saja'
  return t.refs.map((r, i) => (i === 0 ? `Naik ${r}` : `lalu ${r}`)).join(', ')
}

function tripMeta(t: Trip): string {
  const walk = `Jalan kaki ${meters(t.walkM)}`
  if (!t.refs.length) return `${walk}, gratis`
  const transfers = t.transfers > 0 ? `${t.transfers} kali pindah angkot` : 'tanpa pindah angkot'
  return `${walk}, ${transfers}, ±${rupiah(tripFare(t))}`
}

/** Perjalanan digambar sebagai diagram jalur: garis tebal naik angkot, titik-titik jalan kaki. */
function Strip({ trip }: { trip: Trip }) {
  return (
    <span className="strip" aria-hidden="true">
      <i className="start" />
      {trip.legs.map((leg, i) =>
        leg.kind === 'walk' ? (
          <i key={i} className="walk" style={{ flexGrow: leg.seconds }} />
        ) : (
          <span key={i} style={{ display: 'contents', ...withColour(lineColour(leg.route)) }}>
            <i className="stop" />
            <i className="ride" style={{ flexGrow: leg.seconds }} />
            <i className="stop" />
          </span>
        ),
      )}
      <i className="end" />
    </span>
  )
}

interface StepProps {
  pois: Poi[]
  leg: Leg
  next: Leg | undefined
  to: Place
  at: number
  first: boolean
  onRoute: Props['onRoute']
}

function LegStep({ pois, leg, next, to, at, first, onRoute }: StepProps) {
  if (leg.kind === 'walk') {
    const board = next?.kind === 'ride' ? landmarkAt(next.direction, pois, next.fromM) : null
    const target = next?.kind === 'ride' ? `${next.boardStreet ?? 'jalur angkot'}${nearText(board)}` : to.name
    return (
      <li className={first ? 'walk start' : 'walk'}>
        <span className="at">{clock(at)}</span>
        <span className="rail">
          <span className="dot" />
        </span>
        <span className="body">
          <b>Jalan kaki ke {target}</b>
          <small>
            {meters(leg.meters)}, sekitar {minutes(leg.seconds)} menit
          </small>
        </span>
      </li>
    )
  }
  return (
    <li className="ride" style={withColour(lineColour(leg.route))}>
      <span className="at">{clock(at)}</span>
      <span className="rail">
        <RouteChip route={leg.route} />
      </span>
      <span className="body">
        <b>
          Naik {leg.route.ref} arah {leg.direction.name}
        </b>
        <span className="alight">{alightText(landmarkAt(leg.direction, pois, leg.toM), leg.alightStreet)}</span>
        <small>
          {km(leg.meters)} km, sekitar {minutes(leg.seconds)} menit termasuk menunggu, ongkos ±{rupiah(rideFare(leg.meters))}.
        </small>
        <button className="ride-link" onClick={() => onRoute(leg.route.ref, leg.dir)}>
          Lihat jalur {leg.route.ref}
        </button>
      </span>
    </li>
  )
}

export default function TripPlanner({ data, from, to, trips, chosen, onFrom, onTo, onChoose, onRoute, shareUrl, recent, onSwap }: Props) {
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [shared, setShared] = useState<string | null>(null)

  useEffect(() => {
    if (!shared) return
    const id = window.setTimeout(() => setShared(null), SHARE_FEEDBACK_MS)
    return () => window.clearTimeout(id)
  }, [shared])

  const share = async () => {
    if (!shareUrl || !from || !to) return
    const title = `Naik angkot dari ${from.name} ke ${to.name}`
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `${title}, lihat rutenya di Ngangkot:`, url: shareUrl })
        return
      }
      await navigator.clipboard.writeText(shareUrl)
      setShared('Link disalin. Tempel di WhatsApp atau pesan lain.')
    } catch (e: unknown) {
      // Menutup lembar bagikan bukan kesalahan.
      if (e instanceof DOMException && e.name === 'AbortError') return
      setShared('Link tidak bisa disalin otomatis. Salin dari bilah alamat peramban.')
    }
  }

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS)
    return () => window.clearInterval(id)
  }, [])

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
  const starts = trip ? trip.legs.reduce<number[]>((acc, leg, i) => [...acc, acc[i] + leg.seconds * 1000], [now]) : []
  const arrival = starts[starts.length - 1]

  return (
    <div className="planner">
      <h2>Mau ke mana?</h2>

      <div className="od">
        {(from || to) && (
          <button className="swap" onClick={onSwap} aria-label="Tukar titik awal dan tujuan" title="Tukar Dari dan Ke">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4" />
            </svg>
          </button>
        )}
        <PlaceField kind="from" label="Dari" placeholder="Ketik tempat, mis. Stasiun Bandung" value={from} pois={data.pois} recent={recent} onChange={onFrom} />
        {!from && (
          <button className="gps" onClick={locate} disabled={locating}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="7" />
              <circle cx="12" cy="12" r="2.5" fill="currentColor" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            </svg>
            {locating ? 'Mencari lokasi…' : 'Pakai lokasi saya'}
          </button>
        )}
        {gpsError && !from && <p className="warn">{gpsError}</p>}
        <PlaceField kind="to" label="Ke" placeholder="Ketik tujuan, mis. Gedung Sate" value={to} pois={data.pois} recent={recent} onChange={onTo} />
      </div>

      {from && to && trips && trips.length === 0 && (
        <p className="warn" style={{ marginTop: 16 }}>
          Tidak ada angkot dalam jarak 1 km dari titik awal atau tujuan, atau perlu lebih dari dua kali pindah angkot. Coba titik yang lebih dekat
          ke jalan besar.
        </p>
      )}

      {trips && trips.length > 0 && to && (
        <>
          <div className="trips-head">
            <h3>{trips.length} pilihan perjalanan</h3>
            <span>Tercepat di atas</span>
          </div>
          <ul className="trips" aria-label="Pilihan perjalanan">
            {trips.map((t, i) => (
              <li key={t.refs.join('>') || 'jalan'}>
                <button aria-pressed={i === chosen} onClick={() => onChoose(i)} aria-label={`${tripLabel(t)}, sekitar ${minutes(t.seconds)} menit. ${tripMeta(t)}`}>
                  {t.refs.length ? (
                    <span className="chips">
                      {t.legs.map((l, j) => (l.kind === 'ride' ? <RouteChip key={j} route={l.route} /> : null))}
                    </span>
                  ) : (
                    <span className="walkonly">Jalan kaki saja</span>
                  )}
                  <span className="time">
                    {minutes(t.seconds)}
                    <small>mnt</small>
                  </span>
                  <Strip trip={t} />
                  <span className="meta">{tripMeta(t)}</span>
                </button>
              </li>
            ))}
          </ul>

          {trip && (
            <section aria-label="Langkah perjalanan">
              <div className="share">
                <button className="share-btn" onClick={share}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
                  </svg>
                  Bagikan rute ini
                </button>
                <span role="status" className="hint">
                  {shared}
                </span>
              </div>
              <div className="leg-head">
                <h3>Kalau berangkat sekarang</h3>
                <span className="time">
                  {clock(arrival)}
                  <small>tiba</small>
                </span>
              </div>
              <ol className="legs">
                {trip.legs.map((leg, i) => (
                  <LegStep key={i} pois={data.pois} leg={leg} next={trip.legs[i + 1]} to={to} at={starts[i]} first={i === 0} onRoute={onRoute} />
                ))}
                <li className="arrive">
                  <span className="at">{clock(arrival)}</span>
                  <span className="rail">
                    <span className="dot" />
                  </span>
                  <span className="body">
                    <b>Sampai di {to.name}</b>
                  </span>
                </li>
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
            angkot mengikuti data OpenStreetMap. Ongkos juga perkiraan, dari{' '}
            <a href="https://transportforbandung.org/peta/angkot" target="_blank" rel="noopener noreferrer">
              gambaran tarif Transport for Bandung
            </a>
            ; angkot belum memakai tarif resmi, jadi siapkan uang pas.
          </p>
          {from && shareUrl && (
            <p className="note">
              Rutenya tidak sesuai kenyataan?{' '}
              <a href={reportUrl({ from: from.name, to: to.name, url: shareUrl })} target="_blank" rel="noopener noreferrer">
                Laporkan di GitHub
              </a>
              .
            </p>
          )}
        </>
      )}

      <p className="note">
        Lokasi Anda hanya dipakai di perangkat ini. Teks yang Anda ketik dikirim ke layanan pencarian Photon untuk menemukan tempatnya.
      </p>
    </div>
  )
}
