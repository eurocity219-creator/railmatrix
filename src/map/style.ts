/** Eigener Kartenstil: ruhige Fläche, klare Gleise. Daten von OpenStreetMap über OpenFreeMap, Luftbilder von EOX, basemap.at und swisstopo. */
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'

export type Ground = 'map' | 'sat'
const LIGHT = {
  land: '#f4f6fa', wood: '#e3ecdf', grass: '#ebf1e6', town: '#ebedf3', water: '#bcd5ee', road: '#ffffff', roadEdge: '#dfe3ec', house: '#dde1ea', border: '#a9b4cf',
  rail: '#33446f', railSide: '#a3aec8', railCase: '#ffffff', tunnel: '#7b89ad', local: '#9aa5c0', label: '#3b4668', halo: '#ffffff', waterText: '#4a78ab', station: '#ffffff', stationEdge: '#0b1f55', shade: '#5b6a8e', lights: '#ffffff',
}
const DARK: typeof LIGHT = {
  land: '#0e1c47', wood: '#112550', grass: '#10224d', town: '#14265a', water: '#071233', road: '#1c3068', roadEdge: '#0e1c47', house: '#1a2d63', border: '#4a62a8',
  rail: '#a9bcf0', railSide: '#40559a', railCase: '#0e1c47', tunnel: '#6e84c4', local: '#4f65aa', label: '#c9d5f7', halo: '#0b1638', waterText: '#6f97d8', station: '#0e1c47', stationEdge: '#dfe7ff', shade: '#02071c', lights: '#2a4080',
}
const NAME: ExpressionSpecification = ['coalesce', ['get', 'name:de'], ['get', 'name:latin'], ['get', 'name']]
const by = (...stops: number[]): ExpressionSpecification => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops] as unknown as ExpressionSpecification
/** Ab 12 Kilometern steht ein Tunnel schon auf der Europakarte, kürzere kommen dazu, sobald sie mehr als ein Punkt sind */
const LONG: ExpressionSpecification = ['any', ['>=', ['get', 'km'], 12], ['>=', ['zoom'], 7]]
const REG = ['Noto Sans Regular']
const BOLD = ['Noto Sans Bold']
export const COLORS = { route: '#003399', routeDark: '#ffcc00', late: '#d5112d', good: '#0a7f4d', plan: '#5a6a99' }

const OMT = { source: 'omt' } as const
const EOX = '<a href="https://s2maps.eu">Sentinel-2 cloudless</a> by <a href="https://eox.at">EOX</a> (Copernicus Sentinel data 2024)'

export function mapStyle(dark: boolean, ground: Ground, relief: boolean): StyleSpecification {
  const c = dark ? DARK : LIGHT
  const sat = ground === 'sat'
  const label = sat ? '#ffffff' : c.label
  const halo = sat ? 'rgba(6,14,38,.85)' : c.halo
  const rail = sat ? '#ffffff' : c.rail
  const isRail: ExpressionSpecification = ['==', ['get', 'class'], 'rail']
  const isSide: ExpressionSpecification = ['has', 'service']
  const inTunnel: ExpressionSpecification = ['==', ['get', 'brunnel'], 'tunnel']
  const layers: LayerSpecification[] = [{ id: 'land', type: 'background', paint: { 'background-color': sat ? '#0a1a30' : c.land } }]
  if (sat) {
    layers.push(
      { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-fade-duration': 150, 'raster-saturation': 0.12, 'raster-brightness-min': 0.07, 'raster-contrast': 0.08 } },
      { id: 'sat-at', type: 'raster', source: 'sat-at', minzoom: 11, paint: { 'raster-fade-duration': 150 } },
      { id: 'sat-ch', type: 'raster', source: 'sat-ch', minzoom: 11, paint: { 'raster-fade-duration': 150 } },
    )
  } else {
    layers.push(
      { id: 'wood', type: 'fill', ...OMT, 'source-layer': 'landcover', filter: ['match', ['get', 'class'], ['wood'], true, false], paint: { 'fill-color': c.wood, 'fill-antialias': false } },
      { id: 'grass', type: 'fill', ...OMT, 'source-layer': 'landcover', filter: ['match', ['get', 'class'], ['grass', 'wetland'], true, false], paint: { 'fill-color': c.grass, 'fill-antialias': false } },
      { id: 'ice', type: 'fill', ...OMT, 'source-layer': 'landcover', filter: ['match', ['get', 'class'], ['ice'], true, false], paint: { 'fill-color': dark ? '#24397a' : '#ffffff' } },
      { id: 'town', type: 'fill', ...OMT, 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['residential', 'commercial', 'industrial', 'retail', 'railway'], true, false], paint: { 'fill-color': c.town, 'fill-opacity': by(6, 0.5, 11, 1) } },
      { id: 'shade', type: 'hillshade', source: 'dem', maxzoom: 14, paint: { 'hillshade-exaggeration': dark ? 0.35 : 0.24, 'hillshade-shadow-color': c.shade, 'hillshade-highlight-color': c.lights, 'hillshade-accent-color': c.shade } },
      { id: 'water', type: 'fill', ...OMT, 'source-layer': 'water', filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': c.water } },
      { id: 'river', type: 'line', ...OMT, 'source-layer': 'waterway', minzoom: 8, filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'line-color': c.water, 'line-width': by(8, 0.6, 14, 3) } },
      { id: 'road-edge', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 9, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'], true, false], layout: { 'line-cap': 'round' }, paint: { 'line-color': c.roadEdge, 'line-width': by(9, 1, 14, 6, 18, 26) } },
      { id: 'road', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 9, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'], true, false], layout: { 'line-cap': 'round' }, paint: { 'line-color': c.road, 'line-width': by(9, 0.5, 14, 4, 18, 22) } },
      { id: 'footway', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 15, filter: ['match', ['get', 'class'], ['path', 'pedestrian', 'service'], true, false], paint: { 'line-color': c.road, 'line-width': by(15, 0.8, 18, 5) } },
      { id: 'house', type: 'fill', ...OMT, 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': c.house, 'fill-opacity': by(13, 0, 14.5, 1) } },
    )
  }
  layers.push(
    { id: 'border', type: 'line', ...OMT, 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], layout: { 'line-join': 'round' }, paint: { 'line-color': sat ? '#ffffff' : c.border, 'line-opacity': sat ? 0.55 : 1, 'line-width': by(3, 0.7, 10, 2), 'line-dasharray': [3, 1.6] } },
    // Bis Zoom 8 zeichnet das eigene, leichte Netz, danach die genauen Gleise
    { id: 'net', type: 'line', source: 'net', maxzoom: 8.4, filter: ['>', ['get', 'k'], 0], layout: { 'line-join': 'round' }, paint: { 'line-color': rail, 'line-width': by(3, ['match', ['get', 'k'], 1, 0.9, 2, 0.5, 0.25] as unknown as number, 8, ['match', ['get', 'k'], 1, 2.4, 2, 1.7, 1.2] as unknown as number), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.6, sat ? 0.8 : 0.85, 8.4, 0] } },
    // Hauptachsen aus echten Laufwegen: Koralmbahn, LGV und andere Neubaustrecken. Etwas länger sichtbar, bis die genauen Gleise vollständig sind
    { id: 'axes', type: 'line', source: 'net', maxzoom: 9.4, filter: ['==', ['get', 'k'], 0], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': rail, 'line-width': by(3, 1.2, 8, 2.6), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 8.6, sat ? 0.9 : 0.95, 9.4, 0] } },
    { id: 'tram', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 12, filter: ['==', ['get', 'class'], 'transit'], paint: { 'line-color': sat ? '#d7def5' : c.local, 'line-width': by(12, 0.8, 16, 2) } },
    { id: 'rail-side', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 12, filter: ['all', isRail, isSide], paint: { 'line-color': sat ? '#c5cfea' : c.railSide, 'line-width': by(12, 0.5, 17, 2) } },
    { id: 'rail-tunnel', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 9.6, filter: ['all', isRail, ['!', isSide], inTunnel], paint: { 'line-color': sat ? '#ffe27a' : rail, 'line-width': by(9, 1.8, 14, 3.4), 'line-dasharray': [1.8, 1] } },
    // Weiter draußen läuft die Strecke im Tunnel ohne Lücke durch
    { id: 'rail-tunnel-far', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 7.6, maxzoom: 9.6, filter: ['all', isRail, ['!', isSide], inTunnel], paint: { 'line-color': rail, 'line-width': by(8, 1.3, 11, 2.2) } },
    { id: 'rail-case', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 9, filter: ['all', isRail, ['!', isSide], ['!', inTunnel]], paint: { 'line-color': sat ? 'rgba(6,14,38,.65)' : c.railCase, 'line-width': by(9, 2.6, 14, 6.5, 18, 11) } },
    { id: 'rail', type: 'line', ...OMT, 'source-layer': 'transportation', minzoom: 7.6, filter: ['all', isRail, ['!', isSide], ['!', inTunnel]], layout: { 'line-join': 'round' }, paint: { 'line-color': rail, 'line-width': by(8, 1.3, 11, 2.2, 14, 3.2, 18, 5) } },
    // Lange Tunnel sind Hauptachsen und in jeder Zoomstufe zu sehen: dunkles Band mit hellen Strichen
    { id: 'tunnel', type: 'line', source: 'tunnels', filter: LONG, layout: { 'line-cap': 'butt', 'line-join': 'round' }, paint: { 'line-color': sat ? '#0b1f55' : c.stationEdge, 'line-width': by(3, 3.2, 6, 4.6, 10, 7, 14, 9), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, 1, 13.2, 0] } },
    { id: 'tunnel-dash', type: 'line', source: 'tunnels', filter: LONG, paint: { 'line-color': sat ? '#ffe27a' : c.station, 'line-width': by(3, 1.4, 6, 2.2, 10, 3.6, 14, 5), 'line-dasharray': [1.6, 1.1], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, 1, 13.2, 0] } },
    { id: 'tunnel-name', type: 'symbol', source: 'tunnels', minzoom: 8, filter: ['!', ['get', 'sign']], layout: { 'symbol-placement': 'line', 'symbol-spacing': 600, 'text-field': ['get', 'name'], 'text-font': BOLD, 'text-size': by(8, 11, 13, 14), 'text-offset': [0, 1.1] }, paint: { 'text-color': label, 'text-halo-color': halo, 'text-halo-width': 1.6 } },
    { id: 'water-name', type: 'symbol', ...OMT, 'source-layer': 'water_name', layout: { 'text-field': NAME, 'text-font': ['Noto Sans Italic'], 'text-size': by(4, 11, 10, 14), 'text-max-width': 6 }, paint: { 'text-color': sat ? '#cfe3ff' : c.waterText, 'text-halo-color': halo, 'text-halo-width': 1 } },
    { id: 'peak', type: 'symbol', ...OMT, 'source-layer': 'mountain_peak', minzoom: 10, filter: ['<=', ['get', 'rank'], 2], layout: { 'text-field': ['concat', '▲\n', NAME, '\n', ['to-string', ['get', 'ele']], ' m'] as ExpressionSpecification, 'text-font': REG, 'text-size': 11, 'text-max-width': 8 }, paint: { 'text-color': label, 'text-halo-color': halo, 'text-halo-width': 1.2, 'text-opacity': 0.85 } },
    { id: 'place-small', type: 'symbol', ...OMT, 'source-layer': 'place', minzoom: 10, filter: ['match', ['get', 'class'], ['village', 'suburb'], true, false], layout: { 'text-field': NAME, 'text-font': REG, 'text-size': by(10, 11, 14, 14), 'text-max-width': 8 }, paint: { 'text-color': label, 'text-opacity': 0.8, 'text-halo-color': halo, 'text-halo-width': 1.3 } },
    { id: 'place-town', type: 'symbol', ...OMT, 'source-layer': 'place', minzoom: 7, filter: ['==', ['get', 'class'], 'town'], layout: { 'text-field': NAME, 'text-font': REG, 'text-size': by(7, 11, 13, 16), 'text-max-width': 8 }, paint: { 'text-color': label, 'text-halo-color': halo, 'text-halo-width': 1.4 } },
    { id: 'place-city', type: 'symbol', ...OMT, 'source-layer': 'place', minzoom: 3, filter: ['==', ['get', 'class'], 'city'], layout: { 'text-field': NAME, 'text-font': BOLD, 'text-size': by(3, 11, 7, 14, 12, 21), 'text-max-width': 8, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20], 'text-variable-anchor': ['bottom', 'top', 'left', 'right'], 'text-radial-offset': 0.45 }, paint: { 'text-color': label, 'text-halo-color': halo, 'text-halo-width': 1.6 } },
    { id: 'country', type: 'symbol', ...OMT, 'source-layer': 'place', maxzoom: 6, filter: ['==', ['get', 'class'], 'country'], layout: { 'text-field': NAME, 'text-font': BOLD, 'text-size': by(3, 11, 6, 17), 'text-max-width': 6, 'text-letter-spacing': 0.06 }, paint: { 'text-color': label, 'text-opacity': 0.55, 'text-halo-color': halo, 'text-halo-width': 1.4 } },
  )
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      net: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      tunnels: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: '<a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>' },
      ...(sat ? {
        sat: { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 14, attribution: EOX },
        'sat-at': { type: 'raster', tiles: ['https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg'], tileSize: 256, minzoom: 11, maxzoom: 19, bounds: [9.53, 46.37, 17.17, 49.02], attribution: '<a href="https://basemap.at">basemap.at</a>' },
        'sat-ch': { type: 'raster', tiles: ['https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg'], tileSize: 256, minzoom: 11, maxzoom: 19, bounds: [5.95, 45.81, 10.5, 47.81], attribution: '© <a href="https://www.swisstopo.admin.ch">swisstopo</a>' },
      } : {}),
    } as StyleSpecification['sources'],
    terrain: relief ? { source: 'dem', exaggeration: 1.25 } : undefined,
    sky: relief ? { 'sky-color': dark ? '#0b1638' : '#7fb2ea', 'horizon-color': dark ? '#1c3068' : '#e6f0fb', 'fog-color': dark ? '#0e1c47' : '#e9eef7', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85 } : undefined,
    layers,
  }
}
