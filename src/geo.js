// Straight-line (great-circle) distance in kilometres. Points are [lat, lng].
export function distanceKm([lat1, lng1], [lat2, lng2]) {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLng = (lng2 - lng1) * rad
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

export function formatDistance(km, lang) {
  const m = lang === 'ka' ? 'მ' : 'm'
  const k = lang === 'ka' ? 'კმ' : 'km'
  if (km < 1) return `${Math.max(10, Math.round(km * 100) * 10)} ${m}`
  return `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en-US')} ${k}`
}
