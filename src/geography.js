// Curated geography used by the quiz and the place cards. The data set has no
// city or region field, so only unambiguous cases are listed here.
import { distanceKm } from './geo.js'

export const REGIONS = {
  adjara: { ka: 'აჭარა', en: 'Adjara' },
  guria: { ka: 'გურია', en: 'Guria' },
  imereti: { ka: 'იმერეთი', en: 'Imereti' },
  kakheti: { ka: 'კახეთი', en: 'Kakheti' },
  samegrelo: { ka: 'სამეგრელო-ზემო სვანეთი', en: 'Samegrelo-Zemo Svaneti' },
  mtskheta: { ka: 'მცხეთა-მთიანეთი', en: 'Mtskheta-Mtianeti' },
  shidaKartli: { ka: 'შიდა ქართლი', en: 'Shida Kartli' },
  kvemoKartli: { ka: 'ქვემო ქართლი', en: 'Kvemo Kartli' },
  samtskhe: { ka: 'სამცხე-ჯავახეთი', en: 'Samtskhe-Javakheti' },
  racha: { ka: 'რაჭა-ლეჩხუმი და ქვემო სვანეთი', en: 'Racha-Lechkhumi and Kvemo Svaneti' }
}

// Tight boxes and radii: a point outside them simply gets no city.
export const CITIES = {
  tbilisi: { ka: 'თბილისი', en: 'Tbilisi', box: [[41.67, 44.70], [41.765, 44.87]] },
  batumi: { ka: 'ბათუმი', en: 'Batumi', center: [41.648, 41.64], radiusKm: 3 },
  poti: { ka: 'ფოთი', en: 'Poti', center: [42.146, 41.672], radiusKm: 4 }
}
export const OTHER_CITIES = [
  { ka: 'ქუთაისი', en: 'Kutaisi' },
  { ka: 'თელავი', en: 'Telavi' },
  { ka: 'გორი', en: 'Gori' },
  { ka: 'რუსთავი', en: 'Rustavi' },
  { ka: 'ზუგდიდი', en: 'Zugdidi' }
]

// placeId → region, for places whose own name is the settlement.
export const SETTLEMENTS = [
  { id: 12, ka: 'თერჯოლა', en: 'Terjola', region: 'imereti' },
  { id: 21, ka: 'ლელიანი', en: 'Leliani', region: 'kakheti' },
  { id: 98, ka: 'თიანეთი', en: 'Tianeti', region: 'mtskheta' },
  { id: 111, ka: 'დუისი', en: 'Duisi', region: 'kakheti' },
  { id: 119, ka: 'სარფი', en: 'Sarpi', region: 'adjara' },
  { id: 120, ka: 'გონიო', en: 'Gonio', region: 'adjara' },
  { id: 121, ka: 'თელავი', en: 'Telavi', region: 'kakheti' },
  { id: 122, ka: 'მცხეთა', en: 'Mtskheta', region: 'mtskheta' },
  { id: 117, ka: 'ფოთი', en: 'Poti', region: 'samegrelo' },
  { id: 76, ka: 'ბათუმი', en: 'Batumi', region: 'adjara' }
]

export function cityOf(place) {
  const [lat, lng] = place.coords
  for (const [key, c] of Object.entries(CITIES)) {
    const inside = c.box
      ? lat >= c.box[0][0] && lat <= c.box[1][0] && lng >= c.box[0][1] && lng <= c.box[1][1]
      : distanceKm(place.coords, c.center) <= c.radiusKm
    if (inside) return key
  }
  return null
}
