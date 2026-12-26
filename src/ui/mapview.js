import { h, toast } from './dom.js'
import { t, tr, getLang } from '../i18n.js'
import { distanceKm, formatDistance } from '../geo.js'
import { getPosition, requestPosition, onPosition } from '../location.js'
import { filterPlaces } from '../places.js'
import { L, createMap, createCluster, hotdogIcon } from '../map.js'
import { openPlace } from './place.js'
import { openFilters } from './filters.js'

export function createMapView(root, ctx) {
  const canvas = h('div', { class: 'map-canvas' })
  const overlay = h('div', { class: 'map-overlay' })
  const strip = h('div', { class: 'near-strip', hidden: true })
  const pickBar = h('div', { class: 'pick-bar', hidden: true })
  root.append(canvas, overlay, strip, pickBar)

  const map = createMap(canvas).setView([42.0, 43.5], 7)
  L.control.zoom({ position: 'topright' }).addTo(map)
  const cluster = createCluster().addTo(map)
  const markers = new Map()
  let me = null
  let picking = false
  let abortPick = null

  function drawMarkers() {
    const items = filterPlaces(ctx.places, ctx.filters)
    cluster.clearLayers()
    markers.clear()
    for (const p of items) {
      const marker = L.marker(p.coords, { icon: hotdogIcon(p.approximate ? 'approx' : ''), title: tr(p.title), alt: tr(p.title) })
      marker.on('click', () => !picking && openPlace(p, ctx))
      markers.set(p.id, marker)
    }
    cluster.addLayers([...markers.values()])
    count.textContent = items.length ? t('results_count', { n: items.length }) : t('no_results')
    drawStrip(items)
  }

  function drawStrip(items) {
    const pos = getPosition()
    strip.hidden = !pos || !items.length
    if (strip.hidden) return
    const near = items.map((p) => ({ p, d: distanceKm(pos, p.coords) })).sort((a, b) => a.d - b.d).slice(0, 5)
    strip.replaceChildren(h('h2', {}, t('nearby')), h('div', { class: 'strip-row' }, near.map(({ p, d }) =>
      h('button', { class: 'strip-card', type: 'button', onclick: () => openPlace(p, ctx) },
        h('strong', {}, tr(p.title)), h('span', { class: 'muted' }, formatDistance(d, getLang()))))))
  }

  function showPosition(pos) {
    me?.remove()
    me = L.marker(pos, { icon: L.divIcon({ className: 'me', iconSize: [18, 18] }), title: t('you_are_here'), alt: t('you_are_here') }).addTo(map)
  }
  onPosition((pos) => { showPosition(pos); drawMarkers() })

  async function locate() {
    toast(`${t('locating')} ${t('loc_privacy')}`)
    try {
      map.setView(await requestPosition(), 14)
    } catch (e) {
      toast(t(e.message))
    }
  }

  const count = h('p', { class: 'count-pill', role: 'status' })
  function drawChrome() {
    overlay.replaceChildren(
      h('div', { class: 'toolbar' },
        h('input', { type: 'search', class: 'search', placeholder: t('search'), 'aria-label': t('search'), value: ctx.filters.query,
          oninput: (e) => { ctx.filters.query = e.target.value; ctx.filtersChanged() },
          onkeydown: (e) => { if (e.key === 'Enter') { e.target.blur(); fit() } } }),
        h('button', { class: 'btn', type: 'button', onclick: () => openFilters(ctx) }, t('filters'))),
      h('div', { class: 'toolbar between' }, count,
        h('button', { class: 'btn locate', type: 'button', onclick: locate }, `◎ ${t('locate')}`)))
  }

  function fit() {
    const coords = [...markers.values()].map((m) => m.getLatLng())
    const local = filterPlaces(ctx.places, ctx.filters).filter((p) => p.category === 'საქართველო')
    // Start on Georgia when possible; far-away points would zoom out to the world.
    const bounds = local.length ? L.latLngBounds(local.map((p) => p.coords)) : L.latLngBounds(coords)
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
  }

  function focus(place) {
    let marker = markers.get(place.id)
    if (!marker) {
      // The place is hidden by the current filters, so clear them.
      Object.assign(ctx.filters, { query: '', photosOnly: false })
      ctx.filters.seasons.clear()
      ctx.filters.categories.clear()
      drawChrome()
      drawMarkers()
      marker = markers.get(place.id)
    }
    map.invalidateSize()
    cluster.zoomToShowLayer(marker, () => map.setView(place.coords, Math.max(map.getZoom(), 16)))
  }

  function pick(done) {
    let chosen = null
    let marker = null
    const onClick = (e) => {
      const { lat, lng } = e.latlng.wrap()
      chosen = [lat, lng]
      marker?.remove()
      marker = L.marker(chosen, { icon: hotdogIcon('picked') }).addTo(map)
      ok.disabled = false
    }
    const end = () => {
      map.off('click', onClick)
      marker?.remove()
      picking = false
      abortPick = null
      pickBar.hidden = true
    }
    const stop = (result) => { end(); done(result) }
    const ok = h('button', { class: 'btn primary', type: 'button', disabled: true, onclick: () => stop(chosen) }, 'OK')
    picking = true
    // Leaving the map by the bottom menu drops the pick without jumping back.
    abortPick = end
    pickBar.replaceChildren(h('span', {}, t('pick_hint')),
      h('button', { class: 'btn', type: 'button', onclick: () => stop(null) }, t('cancel')), ok)
    pickBar.hidden = false
    map.on('click', onClick)
  }

  drawChrome()
  drawMarkers()
  fit()
  return {
    update: drawMarkers,
    relabel() { drawChrome(); drawMarkers(); const p = getPosition(); if (p) showPosition(p) },
    resize: () => map.invalidateSize(),
    cancelPick: () => abortPick?.(),
    focus, pick
  }
}
