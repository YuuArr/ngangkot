'use client'

import { useSyncExternalStore } from 'react'

const KEY = 'ngangkot:intro-ditutup'
const listeners = new Set<() => void>()

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
const isClosed = () => window.localStorage.getItem(KEY) === '1'

interface Props {
  routes: number
}

/** Penjelasan singkat untuk pengunjung pertama; disembunyikan setelah ditutup. */
export default function Welcome({ routes }: Props) {
  const closed = useSyncExternalStore(subscribe, isClosed, () => true)
  if (closed) return null

  const close = () => {
    window.localStorage.setItem(KEY, '1')
    listeners.forEach(cb => cb())
  }

  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <h2 id="welcome-title">Lihat ke mana saja angkot Bandung pergi</h2>
      <p>
        Setiap garis berwarna di peta adalah satu dari {routes} trayek angkot kota. Kotak kecil yang bergerak di atasnya adalah
        angkotnya.
      </p>
      <ol>
        <li>Pilih trayek di daftar, atau klik garisnya di peta.</li>
        <li>Lihat jalan dan tempat yang dilewati, dari awal sampai akhir.</li>
        <li>Ikuti satu angkot berjalan dan lihat jalan yang sedang dilewatinya.</li>
      </ol>
      <button className="primary" onClick={close}>
        Mengerti
      </button>
    </section>
  )
}
