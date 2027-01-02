'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap, MapMouseEvent, Popup } from 'maplibre-gl'
import { PLAYBACK_S, playbackDistance, prepare } from '@/lib/simulation'
import { positionAt } from '@/lib/geo'
import { directionEnds } from '@/lib/insights'
import { NEARBY_M } from '@/lib/nearby'
import { ngangkotStyle } from '@/lib/mapStyle'
import type { Wisata } from '@/lib/wisata'
import type { Place } from '@/lib/geocode'
import type { Trip } from '@/lib/planner'
import type { AngkotData, LonLat, PoiKind } from '@/lib/types'
import { luminance } from './format'

const FONT = ['Noto Sans Bold']
const BANDUNG: [number, number, number, number] = [107.54, -6.99, 107.74, -6.84]
const FRAME_MS = 50
/** Cukup dekat untuk melihat lingkaran 200 m dan nama jalannya. */
const HERE_ZOOM = 15
const ATTRIB_CLOSE_MS = 2500
/** Jenis tempat yang diberi label di peta; tempat wisata kecil membuat peta terlalu ramai. */
const MAP_POI_KINDS = new Set<PoiKind>(['stasiun', 'terminal', 'kampus', 'mal', 'pasar'])
/** Kamera saat satu tempat wisata dipilih: cukup dekat untuk melihat jalan di sekitarnya. */
const WISATA_ZOOM = 15.5
/** Disalin ke public/ oleh scripts/copy-maplibre-worker.mjs. */
const WORKER_URL = '/maplibre/maplibre-gl-worker.mjs'

export interface Selection {
  ref: string
  dir: number
}

/** Perjalanan yang sedang ditampilkan di tab Cari rute. */
export interface PlanView {
  from: Place | null
  to: Place | null
  trip: Trip | null
}

/** Penanda tempat wisata di tab Wisata. */
export interface WisataView {
  list: Wisata[]
  selected: string | null
}

interface Props {
  data: AngkotData
  selected: Selection | null
  highlight: string[] | null
  plan: PlanView | null
  /** Hanya berlaku saat satu trayek dipilih: satu angkot diputar dari awal sampai ujung jalur. */
  playing: boolean
  restartKey: number
  onPick: (sel: Selection) => void
  /** Klik di tempat yang tidak dilewati garis trayek. */
  onPoint: (coord: LonLat) => void
  /** Ganti gaya peta saat pengguna menekan tombol terang/gelap. */
  theme: 'light' | 'dark'
  /** Titik "angkot apa yang lewat sini?", digambar dengan lingkaran jangkauannya. */
  here: LonLat | null
  /** Tempat wisata yang sedang ditampilkan, atau null di luar tab Wisata. */
  wisata: WisataView | null
  onWisata: (id: string) => void
  onProgress: (meters: number) => void
  /** Dipanggil sekali saat angkot sampai di ujung jalur. */
  onEnd: () => void
}

type Bounds = [number, number, number, number]

/** Ruang kosong di tepi peta agar jalur tidak tertutup legenda (bawah di layar lebar, atas di ponsel). */
/** Sama dengan batas tampilan ponsel di globals.css. */
const NARROW_QUERY = '(max-width: 820px)'
/** Di layar lebar panel melayang menutupi sisi kiri peta, jadi kamera digeser ke kanan. */
function cameraPadding(el: HTMLElement) {
  const narrow = window.matchMedia(NARROW_QUERY).matches || el.clientWidth < 600
  return narrow ? { top: 96, bottom: 24, left: 24, right: 24 } : { top: 60, bottom: 130, left: 490, right: 70 }
}
const boundsOf = (lines: LonLat[][]): Bounds =>
  lines.flat().reduce<Bounds>((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90])
/** Tema dipasang di <html data-theme> oleh skrip di layout dan tombol terang/gelap. */
const isDarkScheme = () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
const featureCollection = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features })

/** Gambar angkot kecil (tampak atas, menghadap ke kanan) untuk satu warna. */
function angkotImage(colour: string, dark: boolean): ImageData {
  const w = 30, h = 16, c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.beginPath()
  g.roundRect(1.5, 1.5, w - 3, h - 3, 4)
  g.fillStyle = colour
  g.fill()
  g.lineWidth = 2
  g.strokeStyle = luminance(colour) < 0.12 && dark ? '#e6e9ee' : '#16181c'
  g.stroke()
  g.fillStyle = 'rgba(20,30,40,.7)'
  g.fillRect(w - 10, 4, 4, h - 8) // kaca depan
  return g.getImageData(0, 0, w, h)
}

export default function MapView({ theme, data, selected, highlight, plan, here, wisata, playing, restartKey, onPick, onPoint, onWisata, onProgress, onEnd }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const [ready, setReady] = useState(false)
  const prepared = useMemo(() => prepare(data.routes), [data])
  const live = useRef({ selected, highlight, plan, here, wisata, playing, onProgress, onPick, onPoint, onWisata, onEnd })
  useEffect(() => {
    live.current = { selected, highlight, plan, here, wisata, playing, onProgress, onPick, onPoint, onWisata, onEnd }
  })
  const sim = useRef(0)

  // ---------- data peta ----------
  const routeFeatures = useMemo(
    () =>
      featureCollection(
        prepared.map(p => ({
          type: 'Feature',
          properties: {
            ref: p.route.ref,
            dir: p.index,
            colour: p.route.colour,
            caseLight: '#16181c',
            caseDark: luminance(p.route.colour) < 0.12 ? '#e6e9ee' : '#000000',
          },
          geometry: { type: 'LineString', coordinates: p.direction.coords },
        })),
      ),
    [prepared],
  )

  // ---------- membuat peta ----------
  useEffect(() => {
    let cancelled = false
    let map: MlMap | null = null
    let popup: Popup | null = null

    import('maplibre-gl').then(maplibregl => {
      if (cancelled || !box.current) return
      maplibregl.setWorkerUrl(WORKER_URL)
      const m = new maplibregl.Map({
        container: box.current,
        style: ngangkotStyle(isDarkScheme() ? 'dark' : 'light'),
        bounds: BANDUNG,
        fitBoundsOptions: { padding: cameraPadding(box.current) },
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      })
      const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 })
      map = m
      popup = tip
      mapRef.current = m
      m.touchZoomRotate.disableRotation()
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

      // Atribusi tetap ada di tombol (i), tapi tidak menutupi peta yang kecil di ponsel.
      // MapLibre membuka atribusi lagi setiap kali daftar sumber berubah, jadi ditutup sesudah sumber awal termuat.
      m.once('style.load', () => {
        window.setTimeout(() => {
          const button = m.getContainer().querySelector<HTMLElement>('.maplibregl-compact-show .maplibregl-ctrl-attrib-button')
          button?.click()
        }, ATTRIB_CLOSE_MS)
      })
      m.on('style.load', () => {
        addLayers(m, routeFeatures, data)
        setReady(true)
        applyState(m, data, live.current.selected, live.current.highlight)
        applyPlan(m, live.current.plan)
        applyHere(m, live.current.here)
        applyWisata(m, live.current.wisata)
      })
      m.on('click', (e: MapMouseEvent) => {
        const spot = m.queryRenderedFeatures(e.point, { layers: ['wisata-dot', 'wisata-label'] })[0]
        if (spot) return live.current.onWisata(String(spot.properties.id))
        const hit = pickAt(m, e)
        if (hit) live.current.onPick(hit)
        else live.current.onPoint([e.lngLat.lng, e.lngLat.lat])
      })
      m.on('mousemove', 'routes-hit', e => {
        m.getCanvas().style.cursor = 'pointer'
        const refs = [...new Set((e.features ?? []).map(f => String(f.properties?.ref)))]
        tip.setLngLat(e.lngLat).setText(`Trayek ${refs.slice(0, 6).join(', ')}${refs.length > 6 ? ` +${refs.length - 6}` : ''}`).addTo(m)
      })
      for (const layer of ['wisata-dot', 'wisata-label']) {
        m.on('mouseenter', layer, () => (m.getCanvas().style.cursor = 'pointer'))
        m.on('mouseleave', layer, () => (m.getCanvas().style.cursor = ''))
      }
      m.on('mouseleave', 'routes-hit', () => {
        m.getCanvas().style.cursor = ''
        tip.remove()
      })
    })

    return () => {
      cancelled = true
      popup?.remove()
      map?.remove()
      mapRef.current = null
    }
  }, [data, prepared, routeFeatures])

  // Gaya peta baru memicu 'style.load', yang memasang ulang semua lapisan dengan warna tema itu.
  const shownTheme = useRef(theme)
  useEffect(() => {
    if (shownTheme.current === theme) return
    shownTheme.current = theme
    mapRef.current?.setStyle(ngangkotStyle(theme))
  }, [theme])

  // ---------- perubahan pilihan ----------
  useEffect(() => {
    const map = mapRef.current
    if (!map?.getSource('routes')) return
    applyState(map, data, selected, highlight)
    applyPlan(map, plan)
    applyHere(map, here)
    applyWisata(map, wisata)
  }, [ready, data, prepared, selected, highlight, plan, here, wisata])

  useEffect(() => {
    sim.current = 0
  }, [selected?.ref, selected?.dir, restartKey])

  // pindahkan kamera saat pilihan berubah
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const planLines = plan && planCoords(plan)
    const lines = planLines?.length
      ? planLines
      : selected
      ? data.routes.find(r => r.ref === selected.ref)!.directions.map(d => d.coords)
      : highlight
        ? data.routes.filter(r => highlight.includes(r.ref)).flatMap(r => r.directions.map(d => d.coords))
        : null
    const padding = cameraPadding(map.getContainer())
    if (wisata && !selected) {
      const spot = wisata.list.find(w => w.id === wisata.selected)
      if (spot) map.easeTo({ center: spot.coord, zoom: Math.max(map.getZoom(), WISATA_ZOOM), padding, duration: 700 })
      else if (wisata.list.length) map.fitBounds(boundsOf([wisata.list.map(w => w.coord)]), { padding, duration: 700, maxZoom: 14 })
      return
    }
    if (here && !selected && !planLines?.length) {
      // Tetap di titik yang diklik; trayek yang lewat bisa membentang ke seluruh kota.
      map.easeTo({ center: here, zoom: Math.max(map.getZoom(), HERE_ZOOM), padding, duration: 700 })
      return
    }
    if (lines) map.fitBounds(boundsOf(lines), { padding, duration: 700, maxZoom: 15 })
    else map.fitBounds(BANDUNG, { padding, duration: 700 })
  }, [ready, data, selected, highlight, plan, here, wisata])

  // ---------- satu angkot di detail trayek ----------
  // Peta umum sengaja tanpa angkot bergerak: ratusan titik yang dipercepat lebih mengganggu daripada membantu.
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let lastDraw = -Infinity
    let lastReport = 0
    let drawnEmpty = false
    const tick = (now: number) => {
      const { playing, selected, onProgress, onEnd } = live.current
      const dt = Math.min(250, now - last) / 1000
      last = now
      const src = mapRef.current?.getSource('vehicles') as GeoJSONSource | undefined
      if (src && !selected) {
        if (!drawnEmpty) src.setData(featureCollection([]))
        drawnEmpty = true
      } else if (src && selected) {
        drawnEmpty = false
        const p = prepared.find(x => x.route.ref === selected.ref && x.index === selected.dir)!
        const wasRunning = sim.current < PLAYBACK_S
        if (playing && wasRunning) sim.current = Math.min(PLAYBACK_S, sim.current + dt)
        const d = playbackDistance(sim.current, p.length)
        if (now - lastDraw > FRAME_MS) {
          lastDraw = now
          src.setData(vehicleCollection([{ ...positionAt(p.direction.coords, p.cum, d), ref: p.route.ref }], true))
        }
        if (now - lastReport > 250 || (wasRunning && sim.current >= PLAYBACK_S)) {
          lastReport = now
          onProgress(d)
        }
        if (playing && wasRunning && sim.current >= PLAYBACK_S) onEnd()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [prepared])

  return (
    <div className="map" ref={box} role="region" aria-label="Peta trayek angkot Bandung">
      {!ready && <div className="loading">Memuat peta…</div>}
    </div>
  )
}

function vehicleCollection(list: { coord: LonLat; bearing: number; ref: string }[], big: boolean) {
  return featureCollection(
    list.map(v => ({
      type: 'Feature',
      properties: { ref: v.ref, rot: v.bearing - 90, big },
      geometry: { type: 'Point', coordinates: v.coord },
    })),
  )
}

function pickAt(map: MlMap, e: MapMouseEvent): Selection | null {
  const pad = 6
  const feats = map.queryRenderedFeatures(
    [
      [e.point.x - pad, e.point.y - pad],
      [e.point.x + pad, e.point.y + pad],
    ],
    { layers: ['routes-hit'] },
  )
  const f = feats[0]
  return f ? { ref: String(f.properties.ref), dir: Number(f.properties.dir) } : null
}

const width = (base: number): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 10, base * 0.6, 13, base, 16, base * 2.2]

function addLayers(map: MlMap, routes: GeoJSON.FeatureCollection, data: AngkotData) {
  const dark = isDarkScheme()
  const empty = featureCollection([])
  map.addSource('routes', { type: 'geojson', data: routes })
  for (const id of ['sel', 'sel-other', 'sel-ends', 'sel-pois', 'plan-walk', 'plan-ride', 'plan-pts', 'here', 'wisata', 'vehicles']) map.addSource(id, { type: 'geojson', data: empty })

  for (const r of data.routes) {
    const name = `angkot-${r.ref}`
    if (!map.hasImage(name)) map.addImage(name, angkotImage(r.colour, dark), { pixelRatio: 2 })
  }

  map.addLayer({ id: 'routes-case', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', dark ? 'caseDark' : 'caseLight'], 'line-width': width(3.6), 'line-opacity': 0.5 } })
  map.addLayer({ id: 'routes-line', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'colour'], 'line-width': width(2.2), 'line-opacity': 0.85 } })
  map.addLayer({ id: 'routes-hit', type: 'line', source: 'routes', paint: { 'line-color': '#000', 'line-width': 14, 'line-opacity': 0 } })
  map.addLayer({ id: 'sel-other', type: 'line', source: 'sel-other', layout: { 'line-cap': 'round' }, paint: { 'line-color': ['get', 'colour'], 'line-width': width(2.6), 'line-opacity': 0.55, 'line-dasharray': [0.5, 2.5] } })
  map.addLayer({ id: 'sel-case', type: 'line', source: 'sel', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'case'], 'line-width': width(8) } })
  map.addLayer({ id: 'sel-line', type: 'line', source: 'sel', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'colour'], 'line-width': width(5.4) } })
  map.addLayer({
    id: 'sel-arrows',
    type: 'symbol',
    source: 'sel',
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'text-field': '›', 'text-font': FONT, 'text-size': 20, 'text-keep-upright': false, 'text-allow-overlap': true },
    paint: { 'text-color': ['get', 'arrow'] },
  })
  map.addLayer({ id: 'sel-ends', type: 'circle', source: 'sel-ends', paint: { 'circle-radius': 7, 'circle-color': dark ? '#eef0f3' : '#16181c', 'circle-stroke-width': 3, 'circle-stroke-color': dark ? '#121417' : '#ffffff' } })
  map.addLayer({ id: 'sel-pois-dot', type: 'circle', source: 'sel-pois', paint: { 'circle-radius': 4, 'circle-color': dark ? '#eef0f3' : '#16181c', 'circle-stroke-width': 1.5, 'circle-stroke-color': dark ? '#121417' : '#ffffff' } })
  map.addLayer({
    id: 'sel-pois-label',
    type: 'symbol',
    source: 'sel-pois',
    layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 12, 'text-anchor': 'left', 'text-offset': [0.8, 0], 'text-optional': true },
    paint: { 'text-color': dark ? '#eef0f3' : '#16181c', 'text-halo-color': dark ? '#121417' : '#ffffff', 'text-halo-width': 1.6 },
  })
  map.addLayer({
    id: 'sel-ends-label',
    type: 'symbol',
    source: 'sel-ends',
    layout: { 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, 1], 'text-max-width': 14 },
    paint: { 'text-color': dark ? '#eef0f3' : '#16181c', 'text-halo-color': dark ? '#121417' : '#ffffff', 'text-halo-width': 2 },
  })
  map.addLayer({ id: 'plan-walk', type: 'line', source: 'plan-walk', layout: { 'line-cap': 'round' }, paint: { 'line-color': dark ? '#eef0f3' : '#16181c', 'line-width': width(2.6), 'line-dasharray': [0.2, 2] } })
  map.addLayer({ id: 'plan-ride-case', type: 'line', source: 'plan-ride', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': dark ? '#121417' : '#ffffff', 'line-width': width(9) } })
  map.addLayer({ id: 'plan-ride', type: 'line', source: 'plan-ride', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'colour'], 'line-width': width(5.4) } })
  map.addLayer({
    id: 'plan-pts',
    type: 'circle',
    source: 'plan-pts',
    paint: {
      'circle-radius': ['case', ['get', 'end'], 8, 6],
      'circle-color': ['case', ['get', 'end'], dark ? '#7fd3b4' : '#0f3d33', dark ? '#eef0f3' : '#ffffff'],
      'circle-stroke-width': 3,
      'circle-stroke-color': ['case', ['get', 'end'], dark ? '#121417' : '#ffffff', '#16181c'],
    },
  })
  map.addLayer({
    id: 'plan-pts-label',
    type: 'symbol',
    source: 'plan-pts',
    layout: { 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, 1], 'text-max-width': 14 },
    paint: { 'text-color': dark ? '#eef0f3' : '#16181c', 'text-halo-color': dark ? '#121417' : '#ffffff', 'text-halo-width': 2 },
  })
  map.addLayer({ id: 'here-area', type: 'fill', source: 'here', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': dark ? '#7fd3b4' : '#0f3d33', 'fill-opacity': 0.12 } })
  map.addLayer({ id: 'here-edge', type: 'line', source: 'here', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': dark ? '#7fd3b4' : '#0f3d33', 'line-width': 1.5, 'line-dasharray': [2, 2] } })
  map.addLayer({
    id: 'here-pt',
    type: 'circle',
    source: 'here',
    filter: ['==', ['geometry-type'], 'Point'],
    paint: { 'circle-radius': 7, 'circle-color': dark ? '#7fd3b4' : '#0f3d33', 'circle-stroke-width': 3, 'circle-stroke-color': dark ? '#121417' : '#ffffff' },
  })
  const ink = dark ? '#7fd3b4' : '#0f3d33'
  const paper = dark ? '#161a18' : '#ffffff'
  map.addLayer({
    id: 'wisata-dot',
    type: 'circle',
    source: 'wisata',
    layout: { 'circle-sort-key': ['case', ['get', 'on'], 1, 0] },
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, ['case', ['get', 'on'], 11, 5], 15, ['case', ['get', 'on'], 12, 8]],
      'circle-color': ['case', ['get', 'on'], ink, paper],
      'circle-stroke-width': ['case', ['get', 'on'], 4, 2.5],
      'circle-stroke-color': ['case', ['get', 'on'], paper, ink],
    },
  })
  map.addLayer({
    id: 'wisata-label',
    type: 'symbol',
    source: 'wisata',
    layout: {
      'text-field': ['get', 'name'],
      'text-font': FONT,
      'text-size': ['case', ['get', 'on'], 14, 12.5],
      'text-anchor': 'left',
      'text-offset': [0.9, 0],
      'text-max-width': 12,
      'text-optional': true,
      'symbol-sort-key': ['case', ['get', 'on'], 0, 1],
    },
    paint: { 'text-color': ink, 'text-halo-color': paper, 'text-halo-width': 2 },
  })
  map.addLayer({
    id: 'vehicle-halo',
    type: 'circle',
    source: 'vehicles',
    filter: ['get', 'big'],
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 12, 16, 22], 'circle-color': '#f2c230', 'circle-opacity': 0.55, 'circle-stroke-width': 2, 'circle-stroke-color': '#1b1f23' },
  })
  map.addLayer({
    id: 'vehicles',
    type: 'symbol',
    source: 'vehicles',
    layout: {
      'icon-image': ['concat', 'angkot-', ['get', 'ref']],
      'icon-rotate': ['get', 'rot'],
      'icon-rotation-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 11, ['case', ['get', 'big'], 1, 0.6], 16, ['case', ['get', 'big'], 1.8, 1.3]],
    },
  })
}

function applyState(map: MlMap, data: AngkotData, selected: Selection | null, highlight: string[] | null) {
  const dark = isDarkScheme()
  const set = (id: string, fc: GeoJSON.FeatureCollection) => (map.getSource(id) as GeoJSONSource | undefined)?.setData(fc)

  let opacity: ExpressionSpecification | number = 0.85
  if (selected) opacity = ['case', ['==', ['get', 'ref'], selected.ref], 0, 0.14]
  else if (highlight) opacity = ['case', ['in', ['get', 'ref'], ['literal', highlight]], 0.95, 0.1]
  map.setPaintProperty('routes-line', 'line-opacity', opacity)
  map.setPaintProperty('routes-case', 'line-opacity', typeof opacity === 'number' ? 0.5 : (['*', 0.6, opacity] as ExpressionSpecification))
  map.setFilter('routes-hit', highlight && !selected ? ['in', ['get', 'ref'], ['literal', highlight]] : null)

  if (!selected) {
    for (const id of ['sel', 'sel-other', 'sel-ends', 'sel-pois']) set(id, featureCollection([]))
    return
  }
  const route = data.routes.find(r => r.ref === selected.ref)!
  const d = route.directions[selected.dir]
  const ends = directionEnds(d.name)
  const props = {
    colour: route.colour,
    case: luminance(route.colour) < 0.12 && dark ? '#e6e9ee' : '#16181c',
    arrow: luminance(route.colour) > 0.45 ? '#111111' : '#ffffff',
  }
  set('sel', featureCollection([{ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: d.coords } }]))
  set(
    'sel-other',
    featureCollection(
      route.directions
        .filter((_, i) => i !== selected.dir)
        .map(o => ({ type: 'Feature', properties: { colour: route.colour }, geometry: { type: 'LineString', coordinates: o.coords } })),
    ),
  )
  set(
    'sel-ends',
    featureCollection(
      [
        { coord: d.coords[0], label: `Berangkat: ${ends.from}` },
        { coord: d.coords[d.coords.length - 1], label: `Tujuan: ${ends.to}` },
      ].map(e => ({ type: 'Feature', properties: { label: e.label }, geometry: { type: 'Point', coordinates: e.coord } })),
    ),
  )
  set(
    'sel-pois',
    featureCollection(
      d.pois
        .map(p => data.pois[p.poi])
        .filter(poi => MAP_POI_KINDS.has(poi.kind) || /^alun/i.test(poi.name))
        .map(poi => ({ type: 'Feature', properties: { name: poi.name }, geometry: { type: 'Point', coordinates: poi.coord } })),
    ),
  )
}

function planCoords(plan: PlanView): LonLat[][] {
  const legs = plan.trip?.legs.map(l => (l.kind === 'ride' ? l.coords : [l.from, l.to])) ?? []
  const ends = [plan.from, plan.to].filter((p): p is Place => p !== null).map(p => [p.coord])
  return [...legs, ...ends]
}

/** Menggambar perjalanan pilihan: garis jalan kaki putus-putus, potongan trayek yang dinaiki, dan titik naik-turun. */
const CIRCLE_STEPS = 48
const M_PER_DEG_LAT = 111_320

/** Lingkaran berjari-jari `radiusM` di sekitar titik, cukup akurat untuk ratusan meter. */
function circle([lon, lat]: LonLat, radiusM: number): LonLat[] {
  const dLat = radiusM / M_PER_DEG_LAT
  const dLon = dLat / Math.cos((lat * Math.PI) / 180)
  return Array.from({ length: CIRCLE_STEPS + 1 }, (_, i) => {
    const a = (i / CIRCLE_STEPS) * 2 * Math.PI
    return [lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)] as LonLat
  })
}

function applyHere(map: MlMap, here: LonLat | null) {
  const src = map.getSource('here') as GeoJSONSource | undefined
  if (!src) return
  src.setData(
    featureCollection(
      here
        ? [
            { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circle(here, NEARBY_M)] } },
            { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: here } },
          ]
        : [],
    ),
  )
}

function applyWisata(map: MlMap, wisata: WisataView | null) {
  const src = map.getSource('wisata') as GeoJSONSource | undefined
  if (!src) return
  src.setData(
    featureCollection(
      (wisata?.list ?? []).map(w => ({
        type: 'Feature',
        properties: { id: w.id, name: w.name, on: w.id === wisata?.selected },
        geometry: { type: 'Point', coordinates: w.coord },
      })),
    ),
  )
}

function applyPlan(map: MlMap, plan: PlanView | null) {
  const dark = isDarkScheme()
  const set = (id: string, fc: GeoJSON.FeatureCollection) => (map.getSource(id) as GeoJSONSource | undefined)?.setData(fc)
  const line = (coords: LonLat[], props: Record<string, unknown> = {}): GeoJSON.Feature => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords } })
  const point = (coord: LonLat, label: string, end: boolean): GeoJSON.Feature => ({ type: 'Feature', properties: { label, end }, geometry: { type: 'Point', coordinates: coord } })
  const legs = plan?.trip?.legs ?? []
  set('plan-walk', featureCollection(legs.flatMap(l => (l.kind === 'walk' ? [line([l.from, l.to])] : []))))
  set(
    'plan-ride',
    featureCollection(
      legs.flatMap(l =>
        l.kind === 'ride' ? [line(l.coords, { colour: l.route.colour, case: luminance(l.route.colour) < 0.12 && dark ? '#e6e9ee' : '#16181c' })] : [],
      ),
    ),
  )
  const rides = legs.filter(l => l.kind === 'ride')
  const pts: GeoJSON.Feature[] = []
  rides.forEach((r, i) => {
    pts.push(point(r.coords[0], i === 0 ? `Naik ${r.route.ref}` : `Pindah ke ${r.route.ref}`, false))
    if (i === rides.length - 1) pts.push(point(r.coords[r.coords.length - 1], `Turun dari ${r.route.ref}`, false))
  })
  if (plan?.from) pts.push(point(plan.from.coord, plan.from.name, true))
  if (plan?.to) pts.push(point(plan.to.coord, plan.to.name, true))
  set('plan-pts', featureCollection(pts))
  if (plan) {
    map.setPaintProperty('routes-line', 'line-opacity', 0.12)
    map.setPaintProperty('routes-case', 'line-opacity', 0.06)
  }
}
