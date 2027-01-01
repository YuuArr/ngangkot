import { indexAt } from '@/lib/geo'
import { directionEnds } from '@/lib/insights'
import { reportUrl } from '@/lib/report'
import { PLAYBACK_S, travelMinutes } from '@/lib/simulation'
import type { AngkotData, RouteDirection, RouteLine } from '@/lib/types'
import { km, luminance, POI_LABEL } from './format'
import RouteChip from './RouteChip'

interface Props {
  data: AngkotData
  route: RouteLine
  dir: number
  /** Jarak angkot simulasi dari awal jalur, dalam meter. */
  progressM: number
  playing: boolean
  onPlay: () => void
  onDir: (i: number) => void
  onBack: () => void
}

const MAX_PLACES = 3

/** Mengelompokkan tempat penting ke jalan tempat angkot berada saat melewatinya. */
function placesByStreet(data: AngkotData, d: RouteDirection): string[][] {
  const groups: string[][] = d.streets.map(() => [])
  for (const p of d.pois) {
    const i = indexAt(d.streets, p.atM)
    const poi = data.pois[p.poi]
    const label = `${poi.name} (${POI_LABEL[poi.kind].toLowerCase()})`
    if (i >= 0 && groups[i].length < MAX_PLACES && !groups[i].includes(label)) groups[i].push(label)
  }
  return groups
}

/** Trayek sangat gelap memakai abu terang di mode gelap supaya diagram jalurnya terlihat. */
const lineColour = (hex: string) => (luminance(hex) < 0.08 ? 'light-dark(#23272a, #d5dbd8)' : hex)

export default function RouteDetail({ data, route, dir, progressM, playing, onPlay, onDir, onBack }: Props) {
  const d = route.directions[dir]
  const ends = directionEnds(d.name)
  const current = indexAt(d.streets, progressM)
  const left = Math.max(0, d.lengthM - progressM)
  const ended = left < 1
  const places = placesByStreet(data, d)
  return (
    <div className="detail" style={{ ['--route' as string]: lineColour(route.colour) }}>
      <button className="back" onClick={onBack}>
        Kembali ke semua trayek
      </button>
      <header className="sign">
        <RouteChip route={route} large />
        <h2>
          {ends.from} <span className="to">ke</span> {ends.to}
          <small>{route.title}</small>
        </h2>
      </header>
      {route.knownAs && <p className="known">Di lapangan disebut {route.knownAs.join(' atau ')}.</p>}

      {route.directions.length > 1 && (
        <div className="dirs" role="group" aria-label="Pilih arah">
          {route.directions.map((x, i) => (
            <button key={x.osmId} aria-pressed={i === dir} onClick={() => onDir(i)}>
              {x.name}
            </button>
          ))}
        </div>
      )}

      {d.gaps > 0 && (
        <p className="warn">
          Garis trayek ini terputus di {d.gaps} titik karena datanya di OpenStreetMap belum lengkap. Bagian yang putus disambung
          garis lurus.
        </p>
      )}

      <dl className="facts">
        <div>
          <dt>Panjang</dt>
          <dd>
            {km(d.lengthM)}
            <small>km</small>
          </dd>
        </div>
        <div>
          <dt>Waktu tempuh</dt>
          <dd>
            {travelMinutes(d.lengthM)}
            <small>mnt</small>
          </dd>
        </div>
        <div>
          <dt>Jalan dilewati</dt>
          <dd>{d.streets.length}</dd>
        </div>
      </dl>

      <section className="player" aria-label="Putar perjalanan angkot">
        <div className="player-head">
          <p className="now" aria-live="polite">
            {progressM <= 0 ? 'Angkot siap di' : ended ? 'Angkot sampai di' : 'Angkot sedang di'}{' '}
            <b>{progressM <= 0 ? ends.from : ended ? ends.to : (d.streets[current]?.name ?? 'awal jalur')}</b>
          </p>
          <button className="play" onClick={onPlay} aria-pressed={playing}>
            {playing ? 'Jeda' : ended ? 'Putar lagi' : progressM > 0 ? 'Lanjutkan' : 'Putar perjalanan'}
          </button>
        </div>
        <div className="bar" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (progressM / d.lengthM) * 100)}%` }} />
        </div>
        <p className="now">
          {ended
            ? `Perjalanan asli sekitar ${travelMinutes(d.lengthM)} menit, diputar dalam ${PLAYBACK_S} detik.`
            : `${km(left)} km lagi ke ${ends.to}, sekitar ${travelMinutes(left)} menit di jalan sebenarnya`}
        </p>
      </section>

      <h3>Rute lengkap</h3>
      <ol className="streets">
        <li className="end">Berangkat dari {ends.from}</li>
        {d.streets.map((s, i) => (
          <li key={`${s.name}-${s.atM}`} className={i === current ? 'on' : i < current ? 'done' : undefined}>
            {s.name}
            {places[i].length > 0 && <small>dekat {places[i].join(', ')}</small>}
          </li>
        ))}
        <li className="end">Sampai di {ends.to}</li>
      </ol>

      {(route.notes?.length || route.checks?.length) && (
        <section aria-labelledby="cek">
          <h3 id="cek">Dibandingkan dengan sumber lain</h3>
          {route.notes?.map(n => (
            <p className="warn" key={n.text}>
              {n.text} <SourceLink data={data} id={n.source} />
            </p>
          ))}
          <div className="compare">
            {route.checks?.map(c => (
              <div className="check" key={c.label}>
                <b>{c.label}</b>: {c.matched} dari {c.total} jalan yang disebut infobdg juga dilewati jalur ini.
                <div className="meter" aria-hidden="true">
                  <i style={{ width: `${(c.matched / c.total) * 100}%` }} />
                </div>
                {c.missing.length > 0 && <small>Tidak ada di jalur ini: {c.missing.join(', ')}.</small>}
              </div>
            ))}
          </div>
          <p className="note">
            Perbedaan bisa berarti rute sudah berubah, salah satu sumber keliru, atau nama jalannya berbeda. Pencocokan nama jalan dilakukan
            otomatis. <SourceLink data={data} id="infobdg" />
          </p>
        </section>
      )}

      <p className="note">
        Waktu tempuh memakai kecepatan rata-rata 20 km/jam, belum termasuk macet dan ngetem. Warna garis mengikuti data
        OpenStreetMap, belum tentu sama dengan warna cat angkotnya.
      </p>
      <p className="note">
        Jalurnya tidak sesuai kenyataan?{' '}
        <a
          href={reportUrl({ ref: route.ref, direction: d.name, url: `${window.location.origin}/#${route.ref}${dir ? `/${dir}` : ''}` })}
          target="_blank"
          rel="noopener noreferrer"
        >
          Laporkan di GitHub
        </a>{' '}
        (perlu akun GitHub gratis).
      </p>
    </div>
  )
}

function SourceLink({ data, id }: { data: AngkotData; id: string }) {
  const src = data.sources?.[id]
  if (!src) return null
  return (
    <a href={src.url} target="_blank" rel="noopener noreferrer">
      Sumber: {src.name}
    </a>
  )
}
