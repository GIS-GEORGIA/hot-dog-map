import { CITIES, cityOf } from './geography.js'

// Turns the GeoJSON features into the objects the UI and the quiz work with.
// The data file keeps its original structure; everything here is derived.

// Points whose description contradicts their coordinates, so they cannot be
// treated as exact even without the usual "approximate" wording.
const UNRELIABLE_IDS = new Set([123])
// Points that stand for a whole country rather than a place.
const COUNTRY_IDS = new Set([144, 145, 147])

const APPROXIMATE = /პირობით|მიახლოებ/
const EPISODE_LINE = /[სს]ეზონი\s*\d*\s*სერია(?:\s*\d+(?![\d:]))?\s*(\d{1,2}:\d{2})?/

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' }

export function parseDescription(html = '', base = '/') {
  const images = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) =>
    m[1].replace(/^\/hot-dog-map\//, base)
  )
  let text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m])

  const links = [...text.matchAll(/https?:\/\/[^\s<]+/g)].map((m) => m[0])
  text = text.replace(/https?:\/\/[^\s<]+/g, '')

  const timecode = text.match(EPISODE_LINE)?.[1] ?? null
  text = text
    .replace(EPISODE_LINE, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')

  return { images, links, text, timecode }
}

export function toPlaces(geojson, base = '/') {
  return geojson.features.map((f) => {
    const p = f.properties
    const [lng, lat] = f.geometry.coordinates
    const ka = parseDescription(p.description_ka, base)
    const en = parseDescription(p.description_en, base)
    return {
      id: p.id,
      title: { ka: p.title_ka, en: p.title_en || p.title_ka },
      text: { ka: ka.text, en: en.text },
      category: p.category,
      season: p.season ?? null,
      episode: p.episode ?? null,
      timecode: ka.timecode,
      images: [...new Set([p.image_url, ...ka.images].filter(Boolean))],
      links: ka.links,
      coords: [lat, lng],
      approximate: APPROXIMATE.test(ka.text) || UNRELIABLE_IDS.has(p.id),
      isCountry: COUNTRY_IDS.has(p.id)
    }
  })
}

export const seasonKey = (place) => (place.season == null ? 'other' : String(place.season))

// City names are searchable even when a title is only in the other language.
function searchText(p) {
  const city = CITIES[cityOf(p)]
  return [p.title.ka, p.title.en, p.text.ka, p.text.en, city?.ka, city?.en].join('\n').toLocaleLowerCase()
}

export function filterPlaces(places, { query = '', seasons, categories, photosOnly = false }) {
  const q = query.trim().toLocaleLowerCase()
  return places.filter(
    (p) =>
      (!seasons?.size || seasons.has(seasonKey(p))) &&
      (!categories?.size || categories.has(p.category)) &&
      (!photosOnly || p.images.length > 0) &&
      (!q || searchText(p).includes(q))
  )
}
