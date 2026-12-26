import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { toPlaces, filterPlaces } from '../src/places.js'
import { distanceKm } from '../src/geo.js'
import { cityOf, SETTLEMENTS, REGIONS } from '../src/geography.js'
import { generateRound, eligiblePlaces, newSession, scoreAnswer, ROUND_LENGTH, DIFFICULTIES } from '../src/quiz/engine.js'
import { buildSubmission, issueUrl } from '../src/submissions.js'

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)))
const places = toPlaces(read('data/locations.geojson'), '/hot-dog-map/')
const byId = new Map(places.map((p) => [p.id, p]))

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

test('every feature is parsed, with plain text and existing photos', () => {
  assert.equal(places.length, 147)
  for (const p of places) {
    assert.doesNotMatch(p.text.ka, /<|https?:/)
    for (const src of p.images) {
      assert.ok(existsSync(new URL(`../public/${src.replace('/hot-dog-map/', '')}`, import.meta.url)), src)
    }
  }
  assert.equal(byId.get(1).timecode, '0:50')
  assert.equal(byId.get(1).text.ka, '')
  assert.equal(byId.get(10).approximate, true)
})

test('search and filters combine', () => {
  const found = filterPlaces(places, { query: 'batumi', seasons: new Set(['3']) })
  assert.ok(found.length > 0)
  assert.ok(found.every((p) => p.season === 3))
  assert.equal(filterPlaces(places, {}).length, 147)
  assert.ok(filterPlaces(places, { query: 'ბათუმ' }).some((p) => p.title.ka === 'Batumi Theatre'))
})

test('curated geography matches the data', () => {
  for (const s of SETTLEMENTS) {
    assert.ok(byId.has(s.id), `place ${s.id}`)
    assert.ok(REGIONS[s.region], s.region)
  }
  assert.equal(cityOf(byId.get(2)), null) // the airport is outside the tight box
  assert.equal(cityOf(byId.get(61)), 'tbilisi')
  assert.equal(cityOf(byId.get(76)), 'batumi')
  assert.equal(cityOf(byId.get(117)), 'poti')
})

test('rounds are complete and every answer is verifiable', () => {
  const usable = new Set(eligiblePlaces(places).map((p) => p.id))
  const seenTypes = new Set()
  for (let seed = 1; seed <= 300; seed++) {
    const difficulty = Object.keys(DIFFICULTIES)[seed % 3]
    const userPosition = seed % 2 ? [41.71, 44.79] : null
    const round = generateRound(places, { difficulty, userPosition, rng: seeded(seed) })
    assert.equal(round.length, ROUND_LENGTH)
    for (const q of round) {
      seenTypes.add(q.type)
      assert.equal(q.options.length, 4)
      assert.equal(new Set(q.options.map((o) => o.id)).size, 4)
      assert.equal(new Set(q.options.map((o) => o.label.ka)).size, 4)
      assert.equal(q.options.filter((o) => o.id === q.correctId).length, 1)
      if (q.type !== 'geography') assert.ok(usable.has(q.subjectId), `${q.type} ${q.subjectId}`)
      if (q.type === 'nearest' || q.type === 'distance') {
        const origin = q.type === 'nearest' ? userPosition : byId.get(q.subjectId).coords
        const best = q.options
          .map((o) => ({ id: o.id, d: distanceKm(origin, byId.get(Number(o.id)).coords) }))
          .sort((a, b) => a.d - b.d)[0]
        assert.equal(best.id, q.correctId)
      }
      if (q.type === 'nearest') assert.ok(userPosition)
    }
  }
  assert.equal(seenTypes.size, 6)
})

test('scoring rewards streaks and resets on a miss', () => {
  let s = newSession()
  s = scoreAnswer(s, true, { difficulty: 'easy' }).session
  const second = scoreAnswer(s, true, { difficulty: 'easy', secondsLeft: 10 })
  assert.equal(second.gained, 20)
  s = scoreAnswer(second.session, false, { difficulty: 'easy' }).session
  assert.deepEqual([s.score, s.xp, s.streak, s.bestStreak], [2, 30, 0, 2])
})

test('submissions carry the details and never the photos themselves', () => {
  const sub = buildSubmission({ type: 'place', name: 'ტესტი', coords: [41.7, 44.8], photoNames: ['a.jpg'] })
  assert.equal(sub.title, '[New place] ტესტი')
  assert.match(sub.body, /41\.700000, 44\.800000/)
  assert.match(issueUrl(sub), /issues\/new\?title=/)
})

test('translations are complete and use natural Georgian', () => {
  const ka = read('src/i18n/ka.json')
  const en = read('src/i18n/en.json')
  assert.deepEqual(Object.keys(ka).sort(), Object.keys(en).sort())
  assert.ok(Object.values(ka).every((v) => v && !/ლოკაცი/.test(v)))
})
