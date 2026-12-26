import { h, sheet } from './dom.js'
import { t, tr, getLang } from '../i18n.js'
import { distanceKm, formatDistance } from '../geo.js'
import { getPosition } from '../location.js'
import { CITIES, cityOf } from '../geography.js'
import { openSubmission } from './community.js'

export const CATEGORY_KEYS = { საქართველო: 'cat_georgia', რუსეთი: 'cat_russia', სხვადასხვა: 'cat_other' }
export const categoryLabel = (c) => (CATEGORY_KEYS[c] ? t(CATEGORY_KEYS[c]) : c)

export function episodeLabel(p) {
  if (p.season == null) return t('season_unknown')
  return [t('season_n', { n: p.season }), p.episode != null && t('episode_n', { n: p.episode })]
    .filter(Boolean).join(' · ')
}

export function distanceLabel(p) {
  const pos = getPosition()
  return pos ? formatDistance(distanceKm(pos, p.coords), getLang()) : null
}

export function placeCard(p, onOpen) {
  const distance = distanceLabel(p)
  return h('button', { class: 'card', type: 'button', onclick: () => onOpen(p) },
    p.images.length
      ? h('img', { class: 'card-img', src: p.images[0], alt: '', loading: 'lazy' })
      : h('span', { class: 'card-img placeholder', 'aria-hidden': 'true' }, '🌭'),
    h('span', { class: 'card-text' },
      h('strong', {}, tr(p.title)),
      h('span', { class: 'muted' }, episodeLabel(p)),
      distance && h('span', { class: 'chip accent' }, distance)))
}

const videoLabel = (url) => (/youtu\.?be/.test(url) ? `▶ ${t('video')}` : `↗ ${t('link')}`)

export function openPlace(place, ctx) {
  const lang = getLang()
  const [lat, lng] = place.coords
  const city = cityOf(place)
  const text = place.text[lang] || place.text.ka
  const distance = distanceLabel(place)
  const near = ctx.places
    .filter((p) => p.id !== place.id)
    .map((p) => ({ p, d: distanceKm(place.coords, p.coords) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
  const external = (href, label, cls = 'btn') =>
    h('a', { class: cls, href, target: '_blank', rel: 'noopener noreferrer' }, label)
  const go = (fn) => () => { dialog.close(); fn() }

  const dialog = sheet(tr(place.title), t('close'),
    place.images.length > 0 && h('div', { class: 'gallery' },
      place.images.map((src) => h('a', { href: src, target: '_blank', rel: 'noopener' },
        h('img', { src, alt: t('photo_of', { name: place.title }) })))),
    h('h2', {}, tr(place.title)),
    h('div', { class: 'chips' },
      h('span', { class: 'chip accent' }, episodeLabel(place)),
      place.timecode && h('span', { class: 'chip' }, t('scene_time', { n: place.timecode })),
      h('span', { class: 'chip' }, city ? tr(CITIES[city]) : categoryLabel(place.category)),
      distance && h('span', { class: 'chip' }, distance),
      place.approximate && h('span', { class: 'chip warn' }, t('approximate'))),
    text
      ? [h('p', { class: 'desc' }, text),
         lang === 'en' && !place.text.en && h('p', { class: 'muted small' }, t('only_georgian'))]
      : h('p', { class: 'muted' }, t('no_info')),
    h('div', { class: 'actions' },
      external(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, t('directions'), 'btn primary'),
      external(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`, t('open_osm')),
      h('button', { class: 'btn', type: 'button', onclick: go(() => ctx.showOnMap(place)) }, t('show_on_map')),
      place.links.map((url) => external(url, videoLabel(url)))),
    h('h3', {}, t('nearby_places')),
    h('ul', { class: 'near-list' }, near.map(({ p, d }) =>
      h('li', {}, h('button', { type: 'button', onclick: go(() => openPlace(p, ctx)) },
        h('span', {}, tr(p.title)), h('span', { class: 'muted' }, formatDistance(d, lang)))))),
    h('div', { class: 'actions' },
      h('button', { class: 'btn ghost', type: 'button', onclick: go(() => openSubmission(ctx, { type: 'correction', place })) }, t('suggest_correction')),
      h('button', { class: 'btn ghost', type: 'button', onclick: go(() => openSubmission(ctx, { type: 'photo', place })) }, t('submit_photo'))))
}
