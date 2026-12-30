'use client'

import { useState } from 'react'
import { insideBbox } from '@/lib/geocode'
import type { LonLat } from '@/lib/types'

const GPS_TIMEOUT_MS = 15_000

/** Membuka "angkot lewat sini" untuk lokasi pengguna, tanpa harus mencari titiknya di peta. */
export default function NearMeButton({ onPoint }: { onPoint: (coord: LonLat) => void }) {
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setError('Peramban ini tidak bisa membaca lokasi. Klik tempatnya di peta.')
      return
    }
    setLocating(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLocating(false)
        const coord: LonLat = [pos.coords.longitude, pos.coords.latitude]
        if (insideBbox(coord)) onPoint(coord)
        else setError('Lokasi Anda di luar Bandung. Klik tempat di peta untuk mencoba.')
      },
      () => {
        setLocating(false)
        setError('Lokasi tidak bisa dibaca. Izinkan lokasi, atau klik tempatnya di peta.')
      },
      { enableHighAccuracy: true, timeout: GPS_TIMEOUT_MS, maximumAge: 60_000 },
    )
  }

  return (
    <div className="nearme">
      <button className="gps" onClick={locate} disabled={locating}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="2.5" fill="currentColor" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </svg>
        {locating ? 'Mencari lokasi…' : 'Angkot apa yang lewat dekat saya?'}
      </button>
      {error ? <p className="warn">{error}</p> : <p className="hint">Atau perbesar peta lalu klik tempat mana saja.</p>}
    </div>
  )
}
