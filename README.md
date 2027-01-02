# Ngangkot

Ngangkot adalah peta interaktif dan pencari rute untuk 38 trayek angkot Kota Bandung. Semua jalur diambil dari data asli OpenStreetMap, bukan digambar manual.

**Coba langsung: https://ngangkot.vercel.app** (contoh satu trayek: https://ngangkot.vercel.app/#02)

## Ringkasan

| | |
| --- | --- |
| Masalah | Rute angkot Bandung jarang tertulis lengkap di satu tempat, apalagi dalam bentuk peta. |
| Solusi | Pipeline data yang mengubah relasi rute OpenStreetMap menjadi peta interaktif: pencari rute dengan pindah angkot, pemutaran perjalanan satu trayek, dan perbandingan dengan sumber lain. |
| Cakupan | Olah data, logika geometri dan simulasi, antarmuka, tes otomatis, dan deploy. |
| Teknologi | Next.js 16, React 19, TypeScript, MapLibre GL, Vitest, Vercel |

![Semua trayek angkot di peta Bandung](docs/semua-trayek.webp)

## Fitur

- **Cari rute.** Pakai lokasi GPS atau ketik titik awal, lalu ketik tujuan. Ngangkot mencarikan angkot yang lewat, paling banyak dua kali pindah angkot, lengkap dengan jalan kaki ke tempat naik, tempat turun dan jam perkiraan. Karena angkot tidak punya halte, setiap langkah menyebut patokan terdekat, misalnya "Bilang 'kiri' di depan MBA ITB, Jalan Tamansari". Lokasi hanya dipakai di perangkat; teks pencarian dikirim ke [Photon](https://photon.komoot.io).
- **Dibandingkan dengan sumber lain.** Setiap trayek dicocokkan dengan daftar jalan [infobdg](https://www.infobdg.com/v2/info-kota/transportasi/trayek-angkot-bandung/) dan nama lapangan dari [peta angkot Transport for Bandung bersama Dishub Kota Bandung (2023)](https://transportforbandung.org/assets/peta/Peta_Angkot_Bandung.pdf). Secara keseluruhan 80% jalan yang disebut infobdg juga dilewati jalur OSM; perbedaannya ditampilkan di detail trayek.
- **Wisata naik angkot.** Tab Wisata berisi 23 tempat yang sering dikunjungi di Kota Bandung, dari Gedung Sate sampai Saung Angklung Udjo, bisa disaring per jenis. Setiap tempat menunjukkan trayek yang lewat kurang dari 400 m, jalan tempat turun dan jarak jalan kakinya, dan tombol "Cari rute ke sini". Tempat yang jauh dari jalur angkot (Tahura, Saung Angklung Udjo) diberi tahu terus terang. Jam buka dan harga tiket sengaja tidak disimpan karena sering berubah. Link `/#wisata/gedung-sate` membuka satu tempat langsung.
- **Angkot apa yang lewat sini?** Klik tempat mana saja di peta, atau pakai lokasi GPS, untuk melihat trayek yang jalurnya kurang dari 200 m dari titik itu, terdekat di atas.
- **Ongkos dan riwayat.** Setiap pilihan perjalanan menampilkan perkiraan ongkos per angkot dan totalnya, dari [gambaran tarif Transport for Bandung](https://transportforbandung.org/peta/angkot) (bukan tarif resmi). Tombol tukar membalik Dari dan Ke, dan lima tempat terakhir ditawarkan lagi saat kolom masih kosong. Riwayat hanya disimpan di perangkat.
- **Laporkan rute salah.** Detail trayek dan hasil cari rute punya tautan ke isu GitHub berisi templat, supaya koreksi dari warga tercatat terbuka.
- **Bisa dipasang di ponsel.** Ngangkot punya manifest dan service worker. Setelah sekali dibuka, daftar trayek dan pencari rute tetap jalan saat sinyal lemah. Peta latar dan pencarian tempat Photon tetap butuh internet.
- **Bagikan rute.** Hasil cari rute punya link sendiri (`/?dari=…&ke=…`) yang bisa dikirim lewat WhatsApp. Penerima langsung melihat rute yang sama.
- **Semua trayek di satu peta.** 38 trayek (01A sampai 35, ditambah Gegerkalong Girang–KPAD) dan 86 jalur per arah, masing-masing dengan warna dari data OpenStreetMap.
- **Detail trayek.** Pilih trayek untuk melihat arah pergi dan pulang, panjang jalur, perkiraan waktu tempuh, urutan jalan yang dilewati, dan tempat penting di sekitarnya. Tombol "Putar perjalanan" menjalankan satu angkot dari ujung ke ujung dalam 25 detik, dan panel menunjukkan jalan yang sedang dilewati. Peta umum sengaja tanpa angkot bergerak supaya tetap tenang dan mudah dibaca.
- **Panduan untuk pengguna baru.** Penjelasan tiga langkah saat pertama kali membuka situs, dan contoh tempat (ITB, Dago, Stasiun Hall) untuk mencari trayek.
- **Fakta.** Jalan yang paling banyak dilewati angkot (Jl. HOS. Cokroaminoto, 16 trayek), trayek terpanjang dan terpendek. Klik nama jalan untuk menyorot semua trayek yang lewat di sana.
- **Pencarian.** Cari dengan nomor trayek, nama jalan atau tempat (misalnya "Dago" atau "ITB").
- **Tautan langsung.** `/#02` membuka trayek 02 dan `/#22/1` membuka arah kedua trayek 22.
- **Mode terang dan gelap** lewat tombol di peta. Bawaannya terang, dan pilihan disimpan di perangkat. Ada juga tampilan ponsel.

| Trayek 02 Abdul Muis – Dago | Ponsel, mode gelap |
| --- | --- |
| ![Detail trayek 02](docs/trayek-02.webp) | ![Tampilan ponsel mode gelap](docs/ponsel-gelap.webp) |

## Teknologi

| Bagian | Pilihan |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Peta | MapLibre GL JS dengan gaya peta buatan sendiri (`lib/mapStyle.ts`, terang dan gelap) di atas data vektor OpenFreeMap (gratis, tanpa kunci API) |
| Data | OpenStreetMap lewat Overpass API |
| Pencarian tempat | Photon (komoot), gratis tanpa kunci API, ditambah tempat penting dari data sendiri |
| Tes | Vitest (93 tes untuk geometri, data wisata dan angkot ke tempat wisata, olah data OSM, pencari rute, patokan turun, angkot terdekat, link perjalanan, ongkos, riwayat, tautan laporan, pencarian tempat, pemutaran dan ringkasan trayek) |
| Hosting | Situs statis, cocok untuk Vercel |

## Cara kerja

```
Overpass API ──► scripts/build-data.ts ──► public/data/angkot.json ──► browser
                  (lib/osm.ts, lib/geo.ts)    (±260 KB)                (components/, lib/simulation.ts)
```

1. **Ambil data.** `scripts/build-data.ts` meminta semua relasi `route=bus|share_taxi|minibus` di sekitar Bandung ke Overpass, beserta geometri jalan, nama jalan dan tempat penting.
2. **Saring.** Hanya relasi dengan tag `network=Angkot Kota Bandung` yang diambil. Angkot lintas daerah dibuang walau nomornya sama (misalnya Cangkuang–Leuwipanjang yang juga bernomor 08). Relasi tanpa tag `network` diterima bila nomornya seperti `02` atau `01A`.
3. **Susun jalur.** Potongan jalan (way) di tiap relasi disambung berurutan menjadi satu garis per arah (`stitchWays`). Potongan dibalik bila perlu, dan celah lebih dari 30 m dicatat.
4. **Ringkas.** Garis disederhanakan (Douglas-Peucker, toleransi 3 m). Setiap jalur mendapat daftar jalan berurutan dan tempat penting dalam radius 80–150 m.
5. **Bandingkan.** `data/sumber-lain.json` berisi nama lapangan, catatan jam operasi, dan hasil pencocokan nama jalan dengan sumber lain. `lib/comparison.ts` menempelkannya ke trayek saat data dibangun dan menolak nomor trayek yang tidak ada.
6. **Cari rute.** `lib/planner.ts` memecah setiap jalur menjadi titik naik-turun tiap 100 m, menghubungkan titik jalur lain yang berjarak hingga 250 m sebagai tempat pindah, lalu menjalankan Dijkstra dengan batas dua kali pindah. Pilihan yang kalah di semua hal (waktu, jalan kaki, jumlah pindah) dibuang.
7. **Pemutaran di browser.** `lib/simulation.ts` menghitung posisi angkot dari lama pemutaran dan panjang jalur, lalu berhenti di ujung. Tidak ada server: semua dihitung di browser.

## Menjalankan

Butuh Node.js 20 atau lebih baru.

```bash
npm install
npm run dev
```

Buka http://localhost:3000.

Perintah lain:

```bash
npm test          # menjalankan tes Vitest
npm run lint      # ESLint
npm run build     # build produksi
npm run data      # mengambil ulang data dari OpenStreetMap
```

`npm run data` menyimpan respons Overpass di `.cache/osm/`. Jika server Overpass sedang sibuk, jalankan `npm run data -- --cached` untuk membangun ulang dari cache. Server lain bisa dipakai dengan variabel `OVERPASS_URL`, misalnya `OVERPASS_URL=https://overpass.kumi.systems/api/interpreter npm run data`.

## Deploy ke Vercel

1. Push repositori ini ke GitHub.
2. Masuk ke https://vercel.com dengan akun GitHub, pilih **Add New → Project**, lalu impor repositori ini.
3. Biarkan pengaturan bawaan (Next.js terdeteksi otomatis) dan klik **Deploy**.

Tidak perlu variabel lingkungan atau kunci API.

## Keterbatasan data

- Data trayek berasal dari kontributor OpenStreetMap. Jalur di lapangan bisa berbeda karena perubahan rute atau data yang belum diperbarui.
- Trayek 29 Abdul Muis – Mengger memiliki 4 celah di data OSM.
- Trayek 11A ke Stasiun Hall berakhir di Jl. Eijkman, kemungkinan karena data OSM belum lengkap.
- Trayek Gegerkalong Girang–KPAD di OSM baru sepanjang sekitar 1,3 km.
- Kecepatan 20 km/jam adalah asumsi untuk perkiraan waktu, bukan jadwal resmi.
- Pencari rute memakai jarak garis lurus ditambah 30% untuk jalan kaki dan menganggap menunggu angkot 5 menit, jadi waktunya perkiraan kasar.
- Jalur trayek 11B, 20 dan 27 paling banyak berbeda dengan daftar jalan infobdg (kurang dari 60% jalan cocok). Belum jelas sumber mana yang lebih baru, jadi jalur OSM tidak diubah dan perbedaannya ditampilkan.
- Menurut infobdg dan peta Dishub 2023, trayek 07 dan 08 jarang menempuh rute penuh; di lapangan dikenal sebagai Gasibu – Ciwastra dan Kiara Artha – Leuwipanjang.
- Letak tempat wisata dari OpenStreetMap; titik Tahura Djuanda masih perkiraan sekitar gerbang Dago Pakar.
- Portal data resmi Pemkot Bandung (data.bandung.go.id) tidak bisa diakses saat data ini dibuat, jadi belum dipakai sebagai pembanding.

## Lisensi

- Kode: [MIT](LICENSE).
- Data trayek, jalan dan tempat: © kontributor [OpenStreetMap](https://www.openstreetmap.org/copyright), dilisensikan di bawah [ODbL](https://opendatacommons.org/licenses/odbl/).
- Peta dasar: [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://openmaptiles.org), data dari OpenStreetMap.
