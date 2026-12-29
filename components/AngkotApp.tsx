'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import type { AngkotData } from '@/lib/types'
import Insights from './Insights'
import RouteDetail from './RouteDetail'
import RouteList from './RouteList'
import type { Selection } from './MapView'

const MapView = dynamic(() => import('./MapView'), { ssr: false, loading: () => <div className="loading">Memuat peta…</div> })

type Tab = 'list' | 'insight'
const SPEEDS = [30, 60, 120] as const

/** Membaca "#02" atau "#22/3" dari alamat halaman. */
function parseHash(hash: string, data: AngkotData): Selection | null {
  const m = hash.match(/^#([0-9]{2}[AB]?)(?:\/(\d+))?$/)
  const route = m && data.routes.find(r => r.ref === m[1])
  if (!route) return null
  return { ref: route.ref, dir: Math.min(Number(m[2] ?? 0), route.directions.length - 1) }
}

export default function AngkotApp() {
  const [data, setData] = useState<AngkotData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Selection | null>(null)
  const [tab, setTab] = useState<Tab>('list')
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
        setSelected(parseHash(window.location.hash, d))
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

  const highlight = useMemo(() => {
    if (!data || !street) return null
    return data.routes.filter(r => r.directions.some(d => d.streets.some(s => s.name === street))).map(r => r.ref)
  }, [data, street])

  if (error) return <p className="loading">Data trayek gagal dimuat ({error}). Coba muat ulang halaman.</p>
  if (!data) return <p className="loading">Memuat data trayek…</p>

  const route = selected && data.routes.find(r => r.ref === selected.ref)
  const status = route ? `Simulasi trayek ${route.ref}` : highlight ? `${highlight.length} trayek lewat ${street}` : `Semua ${data.routes.length} trayek berjalan`

  return (
    <div className="app">
      <aside className="sidebar">
        <header className="top">
          <h1>Angkot Bandung</h1>
          <p className="sub">Peta dan simulasi trayek angkot Kota Bandung dari data OpenStreetMap.</p>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'list'} onClick={() => { setTab('list'); setStreet(null) }}>
              Trayek
            </button>
            <button role="tab" aria-selected={tab === 'insight'} onClick={() => { select(null); setTab('insight') }}>
              Wawasan
            </button>
          </div>
        </header>
        <div className="scroll" role="tabpanel">
          {tab === 'insight' ? (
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
          playing={playing}
          speed={speed}
          restartKey={restartKey}
          onPick={select}
          onProgress={setProgressM}
        />
        <div className="legend">
          <b>{status}</b>
          <div className="ctrls">
            <button aria-pressed={!playing} onClick={() => setPlaying(p => !p)}>
              {playing ? 'Jeda' : 'Putar'}
            </button>
            {route && <button onClick={() => { setRestartKey(k => k + 1); setProgressM(0) }}>Ulang</button>}
            {SPEEDS.map(s => (
              <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>
                {s}×
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
