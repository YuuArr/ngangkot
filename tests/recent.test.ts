import { describe, expect, it } from 'vitest'
import { addRecent, MAX_RECENT, parseRecent } from '../lib/recent'
import type { Place } from '../lib/geocode'

const place = (name: string, lon = 107.6, lat = -6.9): Place => ({ name, detail: '', coord: [lon, lat] })

describe('riwayat tempat', () => {
  it('puts the newest place first and drops duplicates', () => {
    const list = addRecent([place('ITB'), place('Dago', 107.61)], place('Dago', 107.61))
    expect(list.map(p => p.name)).toEqual(['Dago', 'ITB'])
  })

  it('keeps at most MAX_RECENT places', () => {
    let list: Place[] = []
    for (let i = 0; i < 8; i++) list = addRecent(list, place(`T${i}`, 107.6 + i * 0.01))
    expect(list).toHaveLength(MAX_RECENT)
    expect(list[0].name).toBe('T7')
  })

  it('does not store the GPS location', () => {
    expect(addRecent([], place('Lokasi saya'))).toEqual([])
  })

  it('does not change the list it was given', () => {
    const before = [place('ITB')]
    addRecent(before, place('Dago', 107.61))
    expect(before).toHaveLength(1)
  })

  it('ignores stored data that is broken or tampered with', () => {
    expect(parseRecent(null)).toEqual([])
    expect(parseRecent('{not json')).toEqual([])
    expect(parseRecent(JSON.stringify([{ name: 'X', coord: ['a', 1] }, place('ITB')]))).toEqual([place('ITB')])
  })
})
