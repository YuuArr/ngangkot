import type { Trip } from './planner'

/**
 * Perkiraan ongkos satu kali naik angkot berdasarkan jarak, mengikuti gambaran tarif Transport for Bandung
 * (https://transportforbandung.org/peta/angkot). Bukan tarif resmi: angkot Bandung belum memakai tarif tetap,
 * dan sopir bisa meminta ongkos berbeda.
 */
export const FARE_BANDS = [
  { upToKm: 1.5, fare: 3000 },
  { upToKm: 5, fare: 5000 },
] as const
/** Antara 5 dan 20 km ongkos naik dari Rp5.000 ke Rp15.000; antara 20 dan 25 km dari Rp15.000 ke Rp18.000. */
const RAMPS = [
  { fromKm: 5, toKm: 20, fromFare: 5000, toFare: 15000 },
  { fromKm: 20, toKm: 25, fromFare: 15000, toFare: 18000 },
] as const
const ROUND_TO = 1000
const MAX_FARE = 18000

/** Ongkos satu kali naik untuk jarak `meters`, dibulatkan ke seribu rupiah. */
export function rideFare(meters: number): number {
  const km = Math.max(0, meters) / 1000
  for (const band of FARE_BANDS) if (km <= band.upToKm) return band.fare
  for (const r of RAMPS) {
    if (km <= r.toKm) {
      const raw = r.fromFare + ((km - r.fromKm) / (r.toKm - r.fromKm)) * (r.toFare - r.fromFare)
      return Math.round(raw / ROUND_TO) * ROUND_TO
    }
  }
  return MAX_FARE
}

/** Setiap angkot dibayar sendiri, jadi ongkos perjalanan adalah jumlah ongkos tiap kali naik. */
export const tripFare = (trip: Trip): number =>
  trip.legs.reduce((sum, leg) => (leg.kind === 'ride' ? sum + rideFare(leg.meters) : sum), 0)

export const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`
