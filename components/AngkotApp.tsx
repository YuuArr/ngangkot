'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import type { Place } from '@/lib/geocode'
import { matchRoute } from '@/lib/insights'
import { routesNear } from '@/lib/nearby'
import { buildNetwork, pickTrips, planTrips, walkingTrip } from '@/lib/planner'
import { addRecent, parseRecent, RECENT_KEY } from '@/lib/recent'
import { parseTripQuery, tripQuery } from '@/lib/share'
import type { AngkotData, LonLat } from '@/lib/types'
import About from './About'
import Insights from './Insights'
import Nearby from './Nearby'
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
const MAX_TRIPS = 5
const THEME_KEY = 'ngangkot-theme'
type Theme = 'light' | 'dark'

/** Skrip di layout sudah memasang tema tersimpan di <html> sebelum halaman tampil. */
const currentTheme = (): Theme => (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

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
  const [playing, setPlaying] = useState(false)
  const [restartKey, setRestartKey] = useState(0)
  const [progressM, setProgressM] = useState(0)
  const [here, setHere] = useState<LonLat | null>(null)
  const [theme, setTheme] = useState<Theme>(currentTheme)
  const [recent, setRecent] = useState<Place[]>([])

  const remember = (p: Place | null) => {
    if (!p) return
    setRecent(list => {
      const next = addRecent(list, p)
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      } catch {
        // Penyimpanan diblokir: riwayat hanya berlaku sampai halaman ditutup.
      }
      return next
    })
  }

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      // Penyimpanan diblokir (mode privat): tema tetap berganti untuk kunjungan ini.
    }
    setTheme(next)
  }

  useEffect(() => {
    const controller = new AbortController()
    fetch('/data/angkot.json', { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<AngkotData>
      })
      .then(d => {
        setData(d)
        try {
          setRecent(parseRecent(localStorage.getItem(RECENT_KEY)))
        } catch {
          // Penyimpanan diblokir: mulai tanpa riwayat.
        }
        const sel = parseHash(window.location.hash, d)
        setSelected(sel)
        if (sel) setTab('list')
        const shared = sel ? null : parseTripQuery(window.location.search)
        if (shared) {
          setFrom(shared.from)
          setTo(shared.to)
        }
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Gagal memuat data')
      })
    return () => controller.abort()
  }, [])

  // Aplikasi bisa dipasang di ponsel dan tetap terbuka saat sinyal lemah. Hanya di versi produksi,
  // supaya salinan lama tidak mengganggu saat pengembangan.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then(reg => {
        const urls = performance
          .getEntriesByType('resource')
          .map(e => e.name)
          .filter(u => u.startsWith(`${window.location.origin}/_next/static/`))
        reg.active?.postMessage({ type: 'cache-urls', urls })
      })
      .catch(() => {
        // Gagal mendaftar hanya berarti tidak bisa dibuka offline; situs tetap berjalan.
      })
  }, [])

  useEffect(() => {
    if (!data) return
    const onHash = () => {
      const sel = parseHash(window.location.hash, data)
      setSelected(sel)
      if (sel) setTab('list')
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [data])

  const select = useCallback((sel: Selection | null) => {
    setSelected(sel)
    setProgressM(0)
    setPlaying(false)
    if (sel) {
      setTab('list')
      setStreet(null)
    }
    const hash = sel ? `#${sel.ref}${sel.dir ? `/${sel.dir}` : ''}` : ''
    window.history.replaceState(null, '', `${window.location.pathname}${hash}`)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && select(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [select])

  // Link di bilah alamat selalu sama dengan perjalanan yang tampil, supaya bisa langsung disalin.
  useEffect(() => {
    if (!data || tab !== 'plan') return
    const query = from && to ? tripQuery(from, to) : ''
    window.history.replaceState(null, '', `${window.location.pathname}${query}`)
  }, [data, tab, from, to])

  const nearby = useMemo(() => (data && here ? routesNear(data.routes, here) : null), [data, here])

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
    if (nearby && tab === 'list' && !selected) return nearby.length ? nearby.map(n => n.route.ref) : []
    if (street) return data.routes.filter(r => r.directions.some(d => d.streets.some(s => s.name === street))).map(r => r.ref)
    if (tab !== 'list' || !searchTerm) return null
    const poiNames = data.pois.map(p => p.name)
    const refs = data.routes.filter(r => matchRoute(r, searchTerm, poiNames)).map(r => r.ref)
    return refs.length ? refs : null
  }, [data, street, tab, searchTerm, trip, nearby, selected])

  if (error) return <p className="loading">Data trayek gagal dimuat ({error}). Coba muat ulang halaman.</p>
  if (!data) return <p className="loading">Memuat data trayek…</p>

  const route = selected && data.routes.find(r => r.ref === selected.ref)
  const status = route
    ? `Trayek ${route.ref}`
    : tab === 'plan'
      ? trip
        ? trip.refs.length
          ? `Naik trayek ${trip.refs.join(', lalu ')}`
          : 'Cukup jalan kaki'
        : 'Pilih titik awal dan tujuan'
      : nearby && tab === 'list'
      ? `${nearby.length} trayek lewat dekat titik ini`
      : highlight
      ? `${highlight.length} trayek lewat ${street ?? `"${searchTerm}"`}`
      : `${data.routes.length} trayek angkot Kota Bandung`
  const hint = route
    ? 'Titik bulat besar menandai awal dan akhir jalur. Putar perjalanan dari panel untuk melihat angkotnya melaju.'
    : nearby && tab === 'list'
      ? 'Lingkaran menandai jarak 200 m dari titik yang diklik. Klik tempat lain untuk mencoba titik lain.'
      : trip
      ? 'Garis titik-titik adalah jalan kaki, bulatan hijau adalah awal dan tujuan.'
      : 'Klik garis untuk melihat trayeknya, atau klik tempat lain untuk melihat angkot yang lewat di sana.'

  const openTab = (id: Tab) => {
    if (id !== 'list') select(null)
    if (id !== 'facts') setStreet(null)
    setHere(null)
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
          <p className="sub">Peta trayek angkot Kota Bandung dan pencari rute.</p>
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
                remember(p)
              }}
              onTo={p => {
                setTo(p)
                setChosen(0)
                remember(p)
              }}
              recent={recent}
              onSwap={() => {
                setFrom(to)
                setTo(from)
                setChosen(0)
              }}
              onChoose={setChosen}
              onRoute={(ref, dir) => select({ ref, dir })}
              shareUrl={from && to ? `${window.location.origin}${window.location.pathname}${tripQuery(from, to)}` : null}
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
              playing={playing}
              onPlay={() => {
                if (progressM >= route.directions[selected.dir].lengthM - 1) {
                  setRestartKey(k => k + 1)
                  setProgressM(0)
                }
                setPlaying(p => !p)
              }}
              onDir={dir => select({ ref: route.ref, dir })}
              onBack={() => select(null)}
            />
          ) : nearby ? (
            <Nearby routes={nearby} onSelect={(ref, dir) => select({ ref, dir })} onClose={() => setHere(null)} />
          ) : (
            <RouteList data={data} query={query} onQuery={setQuery} onSelect={ref => select({ ref, dir: 0 })} onPoint={setHere} />
          )}
        </div>
      </aside>
      <main className="mapwrap">
        <MapView
          theme={theme}
          data={data}
          selected={selected}
          highlight={highlight}
          plan={plan}
          playing={playing}
          restartKey={restartKey}
          onPick={select}
          here={tab === 'list' && !selected ? here : null}
          onPoint={coord => {
            // Saat perjalanan sedang ditampilkan, klik di peta tidak boleh membuang hasil pencarian.
            if (tab === 'plan' && trip) return
            select(null)
            setStreet(null)
            setTab('list')
            setHere(coord)
          }}
          onProgress={setProgressM}
          onEnd={() => setPlaying(false)}
        />
        <button
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Pakai tampilan terang' : 'Pakai tampilan gelap'}
          title={theme === 'dark' ? 'Tampilan terang' : 'Tampilan gelap'}
        >
          {theme === 'dark' ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4.5" />
              <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
            </svg>
          )}
        </button>
        <div className="legend">
          <p className="status">
            <span className="key" aria-hidden="true" />
            {status}
          </p>
          <p className="hint">{hint}</p>
        </div>
      </main>
    </div>
  )
}
