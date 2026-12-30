import { totals } from '@/lib/insights'
import type { AngkotData } from '@/lib/types'

const REPO = 'https://github.com/YuuArr/ngangkot'

/** Penjelasan proyek untuk pengunjung yang ingin tahu cara pembuatannya. */
export default function About({ data }: { data: AngkotData }) {
  const t = totals(data.routes)
  const updated = new Date(data.generatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="about">
      <h2>Tentang Ngangkot</h2>
      <p>
        Angkot adalah cara keliling Bandung yang murah, tapi rutenya jarang tertulis di satu tempat. Ngangkot mengumpulkan{' '}
        {t.routes} trayek angkot kota ke satu peta, lalu memakainya untuk mencari rute dari satu tempat ke tempat lain.
      </p>

      <h3>Cara kerjanya</h3>
      <ol className="steps">
        <li>
          <b>Mengambil data.</b> Sebuah skrip mengunduh semua relasi rute angkot di Bandung dari OpenStreetMap lewat Overpass API.
        </li>
        <li>
          <b>Menyusun jalur.</b> Potongan jalan di tiap trayek disambung berurutan menjadi satu garis per arah, lalu dirampingkan
          dengan algoritma Douglas-Peucker.
        </li>
        <li>
          <b>Menambah konteks.</b> Setiap jalur diberi daftar jalan yang dilewati dan tempat penting di dekatnya.
        </li>
        <li>
          <b>Membandingkan.</b> Daftar jalan setiap trayek dicocokkan dengan sumber lain, dan nama yang dipakai di lapangan diambil dari
          peta angkot Dishub Kota Bandung bersama Transport for Bandung.
        </li>
        <li>
          <b>Mencari rute.</b> Jalur dipecah menjadi titik naik-turun tiap 100 m. Algoritma Dijkstra mencari kombinasi angkot tercepat,
          paling banyak dua kali pindah.
        </li>
        <li>
          <b>Simulasi di browser.</b> Posisi setiap angkot dihitung dari waktu, panjang jalur dan jarak antarangkot. Tidak ada
          server: semuanya berjalan di perangkat Anda.
        </li>
      </ol>

      <h3>Dibangun dengan</h3>
      <ul className="stack">
        <li>Next.js dan React</li>
        <li>TypeScript</li>
        <li>MapLibre GL</li>
        <li>OpenStreetMap</li>
        <li>Photon</li>
        <li>Vitest</li>
        <li>Vercel</li>
      </ul>

      <h3>Data</h3>
      <p>
        {t.routes} nomor trayek, {t.directions} jalur per arah, {Math.round(t.lengthM / 1000)} km total. Diperbarui dari
        OpenStreetMap pada {updated}. Jalur di lapangan bisa berbeda bila rute berubah atau datanya belum diperbarui.
      </p>

      <p className="links">
        <a href={REPO} target="_blank" rel="noopener noreferrer">
          Lihat kode sumber di GitHub
        </a>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
          Data © kontributor OpenStreetMap (ODbL)
        </a>
      </p>
    </div>
  )
}
