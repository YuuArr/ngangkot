/*
 * Service worker Ngangkot. Menyimpan halaman, kode aplikasi dan data trayek di perangkat, supaya daftar trayek
 * dan pencari rute tetap terbuka saat sinyal lemah. Peta latar (OpenFreeMap) dan pencarian tempat (Photon)
 * tetap butuh internet dan tidak disimpan di sini.
 */
const VERSION = 'ngangkot-v1'
const SHELL = ['/', '/data/angkot.json', '/maplibre/maplibre-gl-worker.mjs', '/icon-192.png']

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const put = (request, response) => {
  if (response.ok) caches.open(VERSION).then(cache => cache.put(request, response))
  return response
}

/** Coba jaringan dulu supaya versi baru langsung terpakai; bila gagal, pakai salinan tersimpan. */
async function fresh(request, fallbackUrl) {
  try {
    const response = await fetch(request)
    put(request, response.clone())
    return response
  } catch {
    return (await caches.match(request)) || (fallbackUrl ? await caches.match(fallbackUrl) : undefined) || Response.error()
  }
}

/** Berkas di /_next/static/ bernama unik per versi, jadi salinan tersimpan selalu benar. */
async function cacheFirst(request) {
  const hit = await caches.match(request)
  if (hit) return hit
  const response = await fetch(request)
  return put(request, response.clone()) && response
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === 'navigate') event.respondWith(fresh(request, '/'))
  else if (url.pathname.startsWith('/_next/static/')) event.respondWith(cacheFirst(request))
  else event.respondWith(fresh(request))
})

/* Kunjungan pertama memuat kode aplikasi sebelum service worker aktif. Halaman lalu mengirim daftar berkasnya
   ke sini supaya ikut disimpan, dan situs langsung bisa dibuka offline sejak kunjungan pertama. */
self.addEventListener('message', event => {
  const urls = event.data && event.data.type === 'cache-urls' && Array.isArray(event.data.urls) ? event.data.urls : []
  const safe = urls.filter(u => typeof u === 'string' && new URL(u, self.location.origin).origin === self.location.origin)
  if (safe.length) event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(safe)).catch(() => {}))
})
