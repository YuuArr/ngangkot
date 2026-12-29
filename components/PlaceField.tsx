'use client'

import { useEffect, useId, useState } from 'react'
import { searchLocal, searchPhoton, type Place } from '@/lib/geocode'
import type { Poi } from '@/lib/types'
import { POI_LABEL } from './format'

interface Props {
  /** Menentukan penanda di kotak Dari/Ke: bulatan untuk awal, kotak untuk tujuan. */
  kind: 'from' | 'to'
  label: string
  placeholder: string
  value: Place | null
  pois: Poi[]
  onChange: (place: Place | null) => void
}

const DEBOUNCE_MS = 350
const MIN_QUERY = 3

/** Kolom pencarian tempat: hasil dari data Ngangkot muncul langsung, hasil Photon menyusul. */
export default function PlaceField({ kind, label, placeholder, value, pois, onChange }: Props) {
  const id = useId()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [remote, setRemote] = useState<{ query: string; places: Place[]; error: string | null }>({ query: '', places: [], error: null })
  const query = text.trim()
  const local = searchLocal(pois, query, p => POI_LABEL[p.kind])

  useEffect(() => {
    if (query.length < MIN_QUERY) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      searchPhoton(query, controller.signal)
        .then(places => setRemote({ query, places, error: null }))
        .catch((e: unknown) => {
          if (!controller.signal.aborted) setRemote({ query, places: [], error: e instanceof Error ? e.message : 'Pencarian tempat gagal' })
        })
    }, DEBOUNCE_MS)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query])

  const fresh = remote.query === query
  const results = [...local, ...(fresh ? remote.places.filter(r => !local.some(l => l.name === r.name)) : [])]
  const pick = (p: Place) => {
    onChange(p)
    setText('')
    setOpen(false)
  }

  if (value) {
    return (
      <div className={`field picked ${kind}`}>
        <span className="label">{label}</span>
        <p>
          <b>{value.name}</b>
          {value.detail && <small>{value.detail}</small>}
        </p>
        <button className="link" onClick={() => onChange(null)} aria-label={`Ganti ${label.toLowerCase()}`}>
          Ganti
        </button>
      </div>
    )
  }

  return (
    <div className={`field ${kind}`}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="search"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={`${id}-list`}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={e => {
          setText(e.target.value)
          setOpen(true)
        }}
        onKeyDown={e => {
          if (e.key === 'Enter' && results[0]) pick(results[0])
          if (e.key === 'Escape') setOpen(false)
        }}
      />
      {open && query.length >= 2 && (
        <ul className="results" id={`${id}-list`} role="listbox" aria-label={`Pilihan ${label.toLowerCase()}`}>
          {results.map(p => (
            <li key={`${p.name}-${p.coord.join()}`} role="option" aria-selected={false}>
              <button onClick={() => pick(p)}>
                <b>{p.name}</b>
                {p.detail && <small>{p.detail}</small>}
              </button>
            </li>
          ))}
          {results.length === 0 && !(fresh && remote.error) && <li className="empty">{query.length < MIN_QUERY || !fresh ? 'Mencari…' : 'Tempat tidak ditemukan di Bandung.'}</li>}
          {fresh && remote.error && <li className="empty">{remote.error}. Coba lagi sebentar, atau ketik nama stasiun, terminal, kampus atau pasar.</li>}
        </ul>
      )}
    </div>
  )
}
