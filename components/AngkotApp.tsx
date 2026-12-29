'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import type { Place } from '@/lib/geocode'
import { matchRoute } from '@/lib/insights'
import { buildNetwork, pickTrips, planTrips, walkingTrip } from '@/lib/planner'
import type { AngkotData } from '@/lib/types'
import About from './About'
import Insights from './Insights'
import RouteDetail from './RouteDetail'
import RouteList from './RouteList'
import TripPlanner from './TripPlanner'
import type { PlanView, Selection } from './MapView'

const MapView = dynamic(() => import('./MapView'), { ssr: false, loading: () => <div className="loading">Memuat peta…</div> })

type Tab = 'plan' | 'list' | 'facts' | 'about'
const TABS: { id: Tab; label: string }[] = [
  { id: 'plan', label: 'Cari rute' },
  { id: 'list', label: 'Trayek' },
  { id: 'facts', label: 'Fakta' },
  { id: 'about', label: 'Tentang' },
]
const SPEEDS = [30, 60, 120] as const
const MAX_TRIPS = 5

/** Membaca "#02" atau "#22/3" dari alamat halaman. */
function parseHash(hash: string, data: AngkotData): Selection | null {
  const m = hash.match(/^#([0-9]{2}[AB]?|[A-Z]{2,6})(?:\/(\d+))?$/)
  const route = m && data.routes.find(r => r.ref === m[1])
  if (!route) return null
  return { ref: route.ref, dir: Math.min(Number(m[2] ?? 0), route.directions.length - 1) }
}

export default function AngkotApp() {
  const [data, setData] = useState<AngkotData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Selection | null>(null)
  const [tab, setTab] = useState<Tab>('plan')
  const [from, setFrom] = useState<Place | null>(null)
  const [to, setTo] = useState<Place | null>(null)
  const [chosen, setChosen] = useState(0)
  const [street, setStreet] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<number>(60)
  const [restartKey, setRestartKey] = useState(0)
  const [progressM, setProgressM] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/data/angkot.json', { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<AngkotData>
      })
      .then(d => {
        setData(d)
        const sel = parseHash(window.location.hash, d)
        setSelected(sel)
        if (sel) setTab('list')
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Gagal memuat data')
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!data) return
    const onHash = () => setSelected(parseHash(window.location.hash, data))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [data])

  const select = useCallback((sel: Selection | null) => {
    setSelected(sel)
    setProgressM(0)
    if (sel) {
      setTab('list')
      setStreet(null)
    }
    const hash = sel ? `#${sel.ref}${sel.dir ? `/${sel.dir}` : ''}` : ''
    window.history.replaceState(null, '', hash || window.location.pathname)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && select(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [select])

  const network = useMemo(() => (data ? buildNetwork(data.routes) : null), [data])
  const trips = useMemo(() => {
    if (!network || !from || !to) return null
    const walk = walkingTrip(from.coord, to.coord)
    return pickTrips([...planTrips(network, from.coord, to.coord, MAX_TRIPS * 2), ...(walk ? [walk] : [])], MAX_TRIPS)
  }, [network, from, to])
  const trip = tab === 'plan' ? (trips?.[chosen] ?? null) : null
  const plan = useMemo<PlanView | null>(() => (tab === 'plan' ? { from, to, trip } : null), [tab, from, to, trip])

  const searchTerm = useDeferredValue(query.trim())
  const highlight = useMemo(() => {
    if (!data) return null
    if (trip) return trip.refs.length ? trip.refs : null
    if (street) return data.routes.filter(r => r.directions.some(d => d.streets.some(s => s.name === street))).map(r => r.ref)
    if (tab !== 'list' || !searchTerm) return null
    const poiNames = data.pois.map(p => p.name)
    const refs = data.routes.filter(r => matchRoute(r, searchTerm, poiNames)).map(r => r.ref)
    return refs.length ? refs : null
  }, [data, street, tab, searchTerm, trip])

  if (error) return <p className="loading">Data trayek gagal dimuat ({error}). Coba muat ulang halaman.</p>
  if (!data) return <p className="loading">Memuat data trayek…</p>

  const route = selected && data.routes.find(r => r.ref === selected.ref)
  const status = route
    ? `Mengikuti satu angkot trayek ${route.ref}`
    : tab === 'plan'
      ? trip
        ? trip.refs.length
          ? `Naik trayek ${trip.refs.join(', lalu ')}`
          : 'Cukup jalan kaki'
        : 'Pilih titik awal dan tujuan'
      : highlight
      ? `${highlight.length} trayek lewat ${street ?? `"${searchTerm}"`}`
      : `Semua ${data.routes.length} trayek berjalan`
  const hint = route
    ? 'Titik bulat besar menandai awal dan akhir jalur.'
    : trip
      ? 'Garis titik-titik adalah jalan kaki, bulatan hijau adalah awal dan tujuan.'
      : 'Klik garis untuk melihat trayeknya.'

  const openTab = (id: Tab) => {
    if (id !== 'list') select(null)
    if (id !== 'facts') setStreet(null)
    setTab(id)
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <header className="top">
          <div className="brand">
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
              <circle cx="11" cy="11" r="11" fill="var(--accent)" />
              <path d="M5 14.5h4.5l3-7H17" fill="none" stroke="var(--accent-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <h1>Ngangkot</h1>
          </div>
          <p className="sub">Peta trayek angkot Kota Bandung, lengkap dengan angkot yang bergerak.</p>
          <div className="tabs" role="tablist" aria-label="Bagian">
            {TABS.map(t => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => openTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </header>
        <div className="scroll" role="tabpanel">
          {tab === 'plan' ? (
            <TripPlanner
              data={data}
              from={from}
              to={to}
              trips={trips}
              chosen={chosen}
              onFrom={p => {
                setFrom(p)
                setChosen(0)
              }}
              onTo={p => {
                setTo(p)
                setChosen(0)
              }}
              onChoose={setChosen}
              onRoute={(ref, dir) => select({ ref, dir })}
            />
          ) : tab === 'about' ? (
            <About data={data} />
          ) : tab === 'facts' ? (
            <Insights data={data} street={street} onStreet={setStreet} onSelect={ref => select({ ref, dir: 0 })} />
          ) : route && selected ? (
            <RouteDetail
              key={`${route.ref}/${selected.dir}`}
              data={data}
              route={route}
              dir={selected.dir}
              progressM={progressM}
              onDir={dir => select({ ref: route.ref, dir })}
              onBack={() => select(null)}
            />
          ) : (
            <RouteList data={data} query={query} onQuery={setQuery} onSelect={ref => select({ ref, dir: 0 })} />
          )}
        </div>
      </aside>
      <main className="mapwrap">
        <MapView
          data={data}
          selected={selected}
          highlight={highlight}
          plan={plan}
          playing={playing}
          speed={speed}
          restartKey={restartKey}
          onPick={select}
          onProgress={setProgressM}
        />
        <div className="legend">
          <p className="status">
            <span className="key" aria-hidden="true" />
            {status}
          </p>
          <p className="hint">{hint}</p>
          <div className="ctrls">
            <button className="play" aria-pressed={!playing} onClick={() => setPlaying(p => !p)}>
              {playing ? 'Jeda' : 'Jalankan'}
            </button>
            {route && (
              <button onClick={() => { setRestartKey(k => k + 1); setProgressM(0) }}>
                Ulang dari awal
              </button>
            )}
            <span className="speed" role="group" aria-label="Kecepatan simulasi">
              {SPEEDS.map(sp => (
                <button key={sp} aria-pressed={speed === sp} onClick={() => setSpeed(sp)} title={`${sp} kali lebih cepat dari aslinya`}>
                  {sp}×
                </button>
              ))}
            </span>
          </div>
        </div>
      </main>
    </div>
  )
}
