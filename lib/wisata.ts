import { distanceM } from './geo'
import { routesNear, type NearbyRoute } from './nearby'
import { WALK_DETOUR } from './planner'
import type { LonLat, RouteLine } from './types'

export type WisataKind = 'sejarah' | 'alam' | 'belanja' | 'budaya' | 'rekreasi'

export interface Wisata {
  /** Dipakai di alamat halaman, misalnya `#wisata/gedung-sate`. */
  id: string
  name: string
  kind: WisataKind
  /** Titik pintu masuk atau pusat tempat, dari OpenStreetMap. */
  coord: LonLat
  /** Satu atau dua kalimat yang tidak cepat berubah. Jam buka dan harga tiket sengaja tidak disimpan. */
  about: string
}

export const KIND_LABEL: Record<WisataKind, string> = {
  sejarah: 'Sejarah',
  alam: 'Alam dan taman',
  belanja: 'Belanja dan kuliner',
  budaya: 'Budaya',
  rekreasi: 'Rekreasi',
}
export const KINDS = Object.keys(KIND_LABEL) as WisataKind[]

/** Trayek sejauh ini dari tempat wisata masih enak dicapai jalan kaki (sekitar lima menit). */
export const ACCESS_M = 400
/** Tempat lain sejauh ini masih disebut "dekat dari sini". */
export const NEAR_WISATA_M = 1000

/** Koordinat dari OpenStreetMap; Tahura memakai titik gerbang Dago Pakar yang masih perkiraan. */
export const WISATA: Wisata[] = [
  { id: 'gedung-sate', name: 'Gedung Sate', kind: 'sejarah', coord: [107.61878, -6.90265], about: 'Kantor Gubernur Jawa Barat yang selesai dibangun tahun 1924. Namanya dari ornamen mirip tusuk sate di puncak atapnya. Di dalamnya ada Museum Gedung Sate.' },
  { id: 'museum-geologi', name: 'Museum Geologi', kind: 'sejarah', coord: [107.62147, -6.90045], about: 'Museum batuan, mineral dan fosil yang dibuka tahun 1928, termasuk replika kerangka Tyrannosaurus rex. Favorit rombongan sekolah.' },
  { id: 'museum-kaa', name: 'Museum Konferensi Asia Afrika', kind: 'sejarah', coord: [107.60956, -6.92107], about: 'Berada di Gedung Merdeka, tempat Konferensi Asia Afrika 1955 digelar. Bersebelahan dengan Jalan Asia Afrika dan dekat Alun-Alun.' },
  { id: 'alun-alun', name: 'Alun-Alun dan Masjid Raya', kind: 'sejarah', coord: [107.60705, -6.92184], about: 'Lapangan berumput sintetis di depan Masjid Raya Bandung, titik nol pusat kota. Ramai sore hari dan akhir pekan.' },
  { id: 'museum-sri-baduga', name: 'Museum Sri Baduga', kind: 'sejarah', coord: [107.60356, -6.93775], about: 'Museum negeri Provinsi Jawa Barat dengan koleksi sejarah dan budaya Sunda, di seberang Lapangan Tegallega.' },
  { id: 'museum-pos', name: 'Museum Pos Indonesia', kind: 'sejarah', coord: [107.6198, -6.90209], about: 'Museum prangko dan sejarah pos di sayap kompleks Gedung Sate, jadi mudah digabung dalam satu kunjungan.' },
  { id: 'itb', name: 'Kampus ITB', kind: 'sejarah', coord: [107.60857, -6.88624], about: 'Kampus Ganesha dengan Aula Barat dan Aula Timur beratap khas rancangan Henri Maclaine Pont tahun 1920.' },
  { id: 'tahura', name: 'Tahura Djuanda', kind: 'alam', coord: [107.63, -6.8578], about: 'Taman Hutan Raya di Dago Pakar dengan jalur jalan kaki di bawah pohon besar, Goa Jepang dan Goa Belanda.' },
  { id: 'kebun-binatang', name: 'Kebun Binatang Bandung', kind: 'alam', coord: [107.60687, -6.89103], about: 'Kebun binatang di Jalan Tamansari, bersebelahan dengan kawasan kampus ITB dan Babakan Siliwangi.' },
  { id: 'babakan-siliwangi', name: 'Babakan Siliwangi', kind: 'alam', coord: [107.60973, -6.88525], about: 'Hutan kota di tengah Bandung dengan jalur jalan di atas pohon (forest walk).' },
  { id: 'taman-lansia', name: 'Taman Lansia', kind: 'alam', coord: [107.62079, -6.90216], about: 'Taman teduh di Jalan Cisangkuy, tepat di belakang Gedung Sate. Tempat jalan santai dan jajan pagi.' },
  { id: 'teras-cikapundung', name: 'Teras Cikapundung', kind: 'alam', coord: [107.60692, -6.8843], about: 'Taman di tepi Sungai Cikapundung, Jalan Siliwangi, dengan amfiteater dan jalan setapak di pinggir sungai.' },
  { id: 'taman-film', name: 'Taman Film', kind: 'alam', coord: [107.6077, -6.89854], about: 'Taman di kolong jalan layang Pasupati dengan layar besar dan tribun untuk nonton bareng.' },
  { id: 'braga', name: 'Jalan Braga', kind: 'belanja', coord: [107.6092, -6.9163], about: 'Jalan bersejarah dengan deretan bangunan art deco, kafe, toko lukisan dan galeri. Paling enak dijelajahi jalan kaki.' },
  { id: 'pasar-baru', name: 'Pasar Baru', kind: 'belanja', coord: [107.60377, -6.9175], about: 'Pusat belanja pakaian, kain dan oleh-oleh, beberapa ratus meter dari Alun-Alun.' },
  { id: 'ciwalk', name: 'Cihampelas Walk', kind: 'belanja', coord: [107.60519, -6.89385], about: 'Mal terbuka di Jalan Cihampelas, kawasan yang sejak lama dikenal dengan toko jins dan oleh-oleh.' },
  { id: 'pvj', name: 'Paris Van Java', kind: 'belanja', coord: [107.59606, -6.889], about: 'Mal di Jalan Sukajadi dengan area belanja dan makan di ruang terbuka.' },
  { id: 'pasar-cihapit', name: 'Pasar Cihapit', kind: 'belanja', coord: [107.6225, -6.90855], about: 'Pasar tradisional kecil yang dikenal dengan kedai makan dan kopi di dalamnya.' },
  { id: 'simpang-dago', name: 'Simpang Dago', kind: 'belanja', coord: [107.61396, -6.88475], about: 'Persimpangan ramai di Jalan Ir. H. Juanda, tempat banyak kedai jajanan dan makan murah.' },
  { id: 'cibaduyut', name: 'Sentra Sepatu Cibaduyut', kind: 'belanja', coord: [107.59407, -6.94923], about: 'Deretan toko sepatu dan tas kulit buatan perajin setempat di sepanjang Jalan Cibaduyut.' },
  { id: 'trans-studio', name: 'Trans Studio Bandung', kind: 'rekreasi', coord: [107.63654, -6.92457], about: 'Taman hiburan dalam ruangan di Jalan Gatot Subroto, menyatu dengan mal.' },
  { id: 'saung-udjo', name: 'Saung Angklung Udjo', kind: 'budaya', coord: [107.6552, -6.89823], about: 'Sanggar angklung yang didirikan Udjo Ngalagena tahun 1966, dengan pertunjukan musik dan tari Sunda.' },
  { id: 'taman-budaya', name: 'Taman Budaya Jawa Barat', kind: 'budaya', coord: [107.61967, -6.87004], about: 'Dikenal juga sebagai Dago Tea House: panggung seni dan amfiteater di lereng Dago.' },
]

export interface Access {
  /** Trayek yang lewat dalam `ACCESS_M`, terdekat dulu. */
  near: NearbyRoute[]
  /** Trayek terdekat, juga saat tidak ada yang lewat dalam `ACCESS_M`. */
  nearest: NearbyRoute | null
}

/** Angkot yang bisa dinaiki ke satu tempat wisata. */
export function accessTo(routes: RouteLine[], place: Wisata): Access {
  const near = routesNear(routes, place.coord, ACCESS_M)
  return { near, nearest: near[0] ?? routesNear(routes, place.coord, Infinity)[0] ?? null }
}

/** Jarak jalan kaki dari jarak garis lurus: ditambah untuk belokan jalan, lalu dibulatkan. */
export function walkLabel(straightM: number): string {
  const m = straightM * WALK_DETOUR
  if (m < 1000) return `±${Math.max(10, Math.round(m / 10) * 10)} m`
  return `±${(m / 1000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`
}

export const filterWisata = (list: Wisata[], kind: WisataKind | null): Wisata[] => (kind ? list.filter(w => w.kind === kind) : list)

/** Tempat wisata lain dalam jarak jalan kaki, terdekat dulu. */
export function nearbyWisata(list: Wisata[], place: Wisata, maxM = NEAR_WISATA_M): { place: Wisata; distM: number }[] {
  return list
    .filter(w => w.id !== place.id)
    .map(w => ({ place: w, distM: distanceM(place.coord, w.coord) }))
    .filter(n => n.distM <= maxM)
    .sort((a, b) => a.distM - b.distM)
}
