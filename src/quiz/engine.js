// Pure quiz logic: question generation and scoring. No DOM here.
// Every answer is computed from the data set or from src/geography.js.
import { distanceKm, formatDistance } from '../geo.js'
import { CITIES, OTHER_CITIES, REGIONS, SETTLEMENTS, cityOf } from '../geography.js'

export const DIFFICULTIES = {
  easy: { seconds: 30, xp: 10, margin: 0.5, nearDistractors: false },
  medium: { seconds: 20, xp: 15, margin: 0.7, nearDistractors: false },
  hard: { seconds: 12, xp: 20, margin: 0.85, nearDistractors: true }
}
export const ROUND_LENGTH = 10
export const TYPES = ['nearest', 'identify', 'guess', 'distance', 'geography', 'pins']

export function shuffle(list, rng = Math.random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const pick = (list, rng) => list[Math.floor(rng() * list.length)]

export const eligiblePlaces = (places) =>
  places.filter((p) => p.title.ka && !p.approximate && !p.isCountry)

const inGeorgia = (p) => p.category === 'საქართველო'

// Picks `count` places that differ in name and are not on top of each other.
function distinct(candidates, taken, count, minKm = 0.3) {
  const out = []
  for (const c of candidates) {
    const clash = [...taken, ...out].some(
      (t) => t.id === c.id || t.title.ka === c.title.ka || distanceKm(t.coords, c.coords) < minKm
    )
    if (!clash) out.push(c)
    if (out.length === count) return out
  }
  return null
}

const placeOption = (p) => ({ id: String(p.id), label: p.title })

// Four places where one is clearly the closest to `origin`.
function closestSet(pool, origin, level, rng) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const four = distinct(shuffle(pool, rng), [], 4)
    if (!four) return null
    const ranked = four
      .map((p) => ({ p, d: distanceKm(origin, p.coords) }))
      .sort((a, b) => a.d - b.d)
    const [first, second] = ranked
    if (first.d <= second.d * level.margin && second.d - first.d >= 0.2) {
      return ranked
    }
  }
  return null
}

const distanceList = (ranked) => ({
  ka: ranked.map((r) => `${r.p.title.ka}: ${formatDistance(r.d, 'ka')}`).join(' · '),
  en: ranked.map((r) => `${r.p.title.en}: ${formatDistance(r.d, 'en')}`).join(' · ')
})

const builders = {
  nearest({ pool, level, rng, userPosition }) {
    if (!userPosition) return null
    const ranked = closestSet(pool, userPosition, level, rng)
    if (!ranked) return null
    return {
      promptKey: 'q_nearest',
      options: shuffle(ranked.map((r) => placeOption(r.p)), rng),
      correctId: String(ranked[0].p.id),
      subjectId: ranked[0].p.id,
      explainKey: 'explain_distances',
      params: { list: distanceList(ranked) }
    }
  },

  distance({ pool, level, rng, used }) {
    const origin = pick(pool.filter((p) => inGeorgia(p) && !used.has(p.id)), rng)
    if (!origin) return null
    const others = pool.filter((p) => inGeorgia(p) && p.title.ka !== origin.title.ka
      && distanceKm(p.coords, origin.coords) > 0.3)
    const ranked = closestSet(others, origin.coords, level, rng)
    if (!ranked) return null
    return {
      promptKey: 'q_distance',
      options: shuffle(ranked.map((r) => placeOption(r.p)), rng),
      correctId: String(ranked[0].p.id),
      subjectId: origin.id,
      explainKey: 'explain_distances',
      params: { name: origin.title, list: distanceList(ranked) }
    }
  },

  identify({ pool, level, rng, used }) {
    const answer = pick(pool.filter((p) => !used.has(p.id)), rng)
    if (!answer) return null
    const rest = pool.filter((p) => p.category === answer.category)
    const ordered = level.nearDistractors
      ? [...rest].sort((a, b) => distanceKm(answer.coords, a.coords) - distanceKm(answer.coords, b.coords))
      : shuffle(rest, rng)
    const others = distinct(ordered, [answer], 3) ?? distinct(shuffle(pool, rng), [answer], 3)
    if (!others) return null
    return {
      promptKey: 'q_identify',
      options: shuffle([answer, ...others].map(placeOption), rng),
      correctId: String(answer.id),
      subjectId: answer.id,
      map: { marker: answer.coords, zoom: inGeorgia(answer) ? 15 : 10 },
      explainKey: 'explain_identify',
      params: { name: answer.title }
    }
  },

  guess({ pool, rng, used }) {
    const answer = pick(pool.filter((p) => !used.has(p.id) && (p.images.length || hasClue(p))), rng)
    if (!answer) return null
    const others = distinct(shuffle(pool, rng), [answer], 3)
    if (!others) return null
    return {
      promptKey: 'q_guess',
      options: shuffle([answer, ...others].map(placeOption), rng),
      correctId: String(answer.id),
      subjectId: answer.id,
      photo: answer.images.length ? pick(answer.images, rng) : null,
      clue: {
        season: answer.season,
        episode: answer.episode,
        text: hasClue(answer) ? answer.text : null
      },
      explainKey: 'explain_identify',
      params: { name: answer.title }
    }
  },

  geography({ pool, rng, used }) {
    if (rng() < 0.5) {
      const s = pick(SETTLEMENTS.filter((x) => !used.has(x.id)), rng)
      if (!s) return null
      const wrong = shuffle(Object.keys(REGIONS).filter((k) => k !== s.region), rng).slice(0, 3)
      return {
        promptKey: 'q_region',
        options: shuffle([s.region, ...wrong], rng).map((k) => ({ id: k, label: REGIONS[k] })),
        correctId: s.region,
        subjectId: s.id,
        explainKey: 'explain_region',
        params: { name: { ka: s.ka, en: s.en }, region: REGIONS[s.region] }
      }
    }
    const candidates = pool.filter((p) => !used.has(p.id) && cityOf(p) && !namesACity(p))
    // Choose the city first so that Tbilisi is not nearly always the answer.
    const city = pick([...new Set(candidates.map(cityOf))], rng)
    const place = pick(candidates.filter((p) => cityOf(p) === city), rng)
    if (!place) return null
    const wrong = shuffle(
      [...Object.entries(CITIES).filter(([k]) => k !== city).map(([, c]) => c), ...OTHER_CITIES],
      rng
    ).slice(0, 3)
    const label = { ka: CITIES[city].ka, en: CITIES[city].en }
    return {
      promptKey: 'q_city',
      options: shuffle([
        { id: city, label },
        ...wrong.map((c) => ({ id: c.en, label: { ka: c.ka, en: c.en } }))
      ], rng),
      correctId: city,
      subjectId: place.id,
      explainKey: 'explain_city',
      params: { name: place.title, city: label }
    }
  },

  pins({ pool, level, rng, used }) {
    const georgian = pool.filter(inGeorgia)
    const answer = pick(georgian.filter((p) => !used.has(p.id)), rng)
    if (!answer) return null
    const city = cityOf(answer)
    let rest = georgian.filter((p) => (city ? cityOf(p) === city : true))
    rest = level.nearDistractors
      ? [...rest].sort((a, b) => distanceKm(answer.coords, a.coords) - distanceKm(answer.coords, b.coords))
      : shuffle(rest, rng)
    // Pins need to be far enough apart to tap and to tell apart.
    const others = distinct(rest, [answer], 3, 0.6) ?? distinct(shuffle(georgian, rng), [answer], 3, 0.6)
    if (!others) return null
    const all = shuffle([answer, ...others], rng)
    const letters = ['A', 'B', 'C', 'D']
    return {
      promptKey: 'q_pins',
      options: all.map((p, i) => ({ id: String(p.id), label: { ka: letters[i], en: letters[i] } })),
      correctId: String(answer.id),
      subjectId: answer.id,
      map: { pins: all.map((p, i) => ({ id: String(p.id), letter: letters[i], coords: p.coords })) },
      explainKey: 'explain_pins',
      params: { name: answer.title, letter: { ka: letters[all.indexOf(answer)], en: letters[all.indexOf(answer)] } }
    }
  }
}

const words = (title) => title.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3)
// A description is only a clue if it does not spell out the answer.
function hasClue(p) {
  if (!p.text.ka) return false
  const text = p.text.ka.toLocaleLowerCase()
  if (/^[\s.]*წერტილი[^\n]*$/.test(text)) return false
  return !words(p.title.ka).some((w) => text.includes(w.slice(0, 5)))
}
const namesACity = (p) => /თბილის|tbilisi|ბათუმ|batumi|ფოთ|poti/i.test(`${p.title.ka} ${p.title.en}`)

export function generateRound(places, { difficulty = 'medium', userPosition = null, rng = Math.random, length = ROUND_LENGTH } = {}) {
  const level = DIFFICULTIES[difficulty]
  const pool = eligiblePlaces(places)
  const used = new Set()
  const types = TYPES.filter((t) => t !== 'nearest' || userPosition)
  const questions = []
  let queue = []
  for (let guard = 0; questions.length < length && guard < length * 10; guard++) {
    if (!queue.length) queue = shuffle(types, rng)
    const type = queue.pop()
    // "Nearest to me" has one answer per area, so ask it once per round.
    if (type === 'nearest' && questions.some((q) => q.type === 'nearest')) continue
    const q = builders[type]({ pool, level, rng, used, userPosition })
    if (!q) continue
    used.add(q.subjectId)
    questions.push({ type, ...q })
  }
  return questions
}

export const newSession = () => ({ score: 0, xp: 0, streak: 0, bestStreak: 0, answers: [] })

export function scoreAnswer(session, correct, { difficulty, secondsLeft = 0 }) {
  const streak = correct ? session.streak + 1 : 0
  const gained = correct
    ? DIFFICULTIES[difficulty].xp + Math.floor(secondsLeft / 2) + Math.min(streak - 1, 5) * 5
    : 0
  return {
    session: {
      score: session.score + (correct ? 1 : 0),
      xp: session.xp + gained,
      streak,
      bestStreak: Math.max(session.bestStreak, streak),
      answers: [...session.answers, correct]
    },
    gained
  }
}
