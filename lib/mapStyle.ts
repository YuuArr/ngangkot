import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl'

/**
 * Gaya peta Ngangkot di atas data OpenFreeMap (skema OpenMapTiles), gratis tanpa kunci API.
 * Peta dasar sengaja tenang: tanah abu kehijauan, jalan putih, taman dan sungai berwarna lembut,
 * supaya warna trayek angkot dan penanda wisata yang paling menonjol.
 */
export const PALETTE = {
  light: { ground: '#EEF0EA', park: '#D2E2CF', wood: '#C6DBC3', water: '#A9CBDA', building: '#E2E5DE', minor: '#FFFFFF', major: '#FFFFFF', casing: '#D3D9CF', rail: '#B9C0BB', label: '#5A625E', waterLabel: '#4F7A8C', halo: '#EEF0EA' },
  dark: { ground: '#15201C', park: '#1E3328', wood: '#20392C', water: '#2E5262', building: '#1B2823', minor: '#26322D', major: '#34433D', casing: '#15201C', rail: '#3A4A43', label: '#A9B8B0', waterLabel: '#7FAFC2', halo: '#15201C' },
} as const
export type MapTheme = keyof typeof PALETTE

const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> Data dari <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
const MAJOR = ['motorway', 'trunk', 'primary', 'secondary']
const isLine: ExpressionSpecification = ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false]
const isPoly: ExpressionSpecification = ['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false]
const classIn = (classes: string[]): ExpressionSpecification => ['match', ['get', 'class'], classes, true, false]
const roadWidth = (z11: number, z15: number, z17: number): ExpressionSpecification => ['interpolate', ['exponential', 1.5], ['zoom'], 11, z11, 15, z15, 17, z17]

export function ngangkotStyle(theme: MapTheme): StyleSpecification {
  const c = PALETTE[theme]
  const src = { source: 'omt' } as const
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: ATTRIBUTION } },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': c.ground } },
      { id: 'wood', type: 'fill', ...src, 'source-layer': 'landcover', filter: ['all', isPoly, classIn(['wood', 'forest'])], paint: { 'fill-color': c.wood } },
      { id: 'grass', type: 'fill', ...src, 'source-layer': 'landcover', filter: ['all', isPoly, classIn(['grass'])], paint: { 'fill-color': c.park, 'fill-opacity': 0.7 } },
      { id: 'park', type: 'fill', ...src, 'source-layer': 'park', filter: isPoly, paint: { 'fill-color': c.park } },
      { id: 'water', type: 'fill', ...src, 'source-layer': 'water', filter: isPoly, paint: { 'fill-color': c.water } },
      { id: 'river', type: 'line', ...src, 'source-layer': 'waterway', filter: ['all', isLine, ['==', ['get', 'class'], 'river']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.5, 15, 5] } },
      { id: 'stream', type: 'line', ...src, 'source-layer': 'waterway', filter: ['all', isLine, ['!=', ['get', 'class'], 'river']], paint: { 'line-color': c.water, 'line-width': 1, 'line-opacity': 0.7 } },
      { id: 'building', type: 'fill', ...src, 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': c.building } },
      { id: 'road-minor', type: 'line', ...src, 'source-layer': 'transportation', filter: ['all', isLine, classIn(['tertiary', 'minor', 'service'])], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.minor, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 0.6, 15, 4, 17, 10] } },
      { id: 'road-major-casing', type: 'line', ...src, 'source-layer': 'transportation', filter: ['all', isLine, classIn(MAJOR)], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.casing, 'line-width': roadWidth(2.5, 11, 24) } },
      { id: 'road-major', type: 'line', ...src, 'source-layer': 'transportation', filter: ['all', isLine, classIn(MAJOR)], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.major, 'line-width': roadWidth(1.5, 8, 20) } },
      { id: 'rail', type: 'line', ...src, 'source-layer': 'transportation', filter: ['all', isLine, ['==', ['get', 'class'], 'rail']], paint: { 'line-color': c.rail, 'line-width': 1.6, 'line-dasharray': [3, 2] } },
      { id: 'river-name', type: 'symbol', ...src, 'source-layer': 'waterway', filter: ['all', isLine, ['has', 'name']], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-letter-spacing': 0.05 }, paint: { 'text-color': c.waterLabel, 'text-halo-color': c.halo, 'text-halo-width': 1.5 } },
      { id: 'road-name', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 14, filter: classIn(['primary', 'secondary', 'trunk', 'tertiary']), layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11 }, paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.5 } },
      { id: 'place', type: 'symbol', ...src, 'source-layer': 'place', filter: classIn(['suburb', 'quarter', 'town', 'city']), layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11.5, 'text-letter-spacing': 0.04 }, paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.5, 'text-opacity': 0.8 } },
    ],
  }
}
