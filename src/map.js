import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'

const HOTDOG = `<svg viewBox="0 0 32 32" aria-hidden="true"><g transform="rotate(-35 16 16)">
<rect x="3" y="11" width="26" height="13" rx="6.5" fill="#f4b64a" stroke="#8a4b12" stroke-width="1.2"/>
<rect x="1" y="10" width="30" height="8" rx="4" fill="#c8402b" stroke="#7a1f12" stroke-width="1.2"/>
<path d="M5 14q2.75-3.5 5.5 0t5.5 0 5.5 0 5.5 0" fill="none" stroke="#ffd93b" stroke-width="2" stroke-linecap="round"/></g></svg>`

export const hotdogIcon = (extra = '') =>
  L.divIcon({
    className: `pin ${extra}`,
    html: `<span class="pin-body">${HOTDOG}</span>`,
    iconSize: [40, 48],
    iconAnchor: [20, 46]
  })

export const letterIcon = (letter, state = '') =>
  L.divIcon({
    className: `pin letter ${state}`,
    html: `<span class="pin-body"><b>${letter}</b></span>`,
    iconSize: [40, 48],
    iconAnchor: [20, 46]
  })

export function createMap(el, options = {}) {
  const map = L.map(el, { zoomControl: false, ...options })
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
  }).addTo(map)
  return map
}

export function createCluster() {
  return L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 50,
    iconCreateFunction: (c) =>
      L.divIcon({ className: 'cluster', html: `<span>${c.getChildCount()}</span>`, iconSize: [44, 44] })
  })
}

export { L }
