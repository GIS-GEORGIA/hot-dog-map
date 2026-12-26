import '@fontsource-variable/noto-sans-georgian'
import './style.css'
import dataUrl from '../data/locations.geojson?url'
import { t, getLang, setLang } from './i18n.js'
import { toPlaces } from './places.js'
import { h } from './ui/dom.js'
import { createMapView } from './ui/mapview.js'
import { createQuizView } from './ui/quizview.js'
import { renderExplore } from './ui/explore.js'
import { setupInstall } from './ui/install.js'

const VIEWS = ['map', 'quiz', 'explore']
const ICONS = { map: '🗺️', quiz: '🎯', explore: '🌭' }
const $ = (id) => document.getElementById(id)
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
let theme = localStorage.getItem('theme') || (darkQuery.matches ? 'dark' : 'light')
let mapView, quizView, drawExplore
// Registered at once: the browser may offer installation before the data loads.
const labelInstall = setupInstall($('install'))

const ctx = {
  places: [],
  sortNear: false,
  filters: { query: '', seasons: new Set(), categories: new Set(), photosOnly: false },
  filtersChanged() {
    mapView?.update()
    if (currentView() === 'explore') drawExplore?.()
  },
  showOnMap(place) {
    navigate('map')
    mapView.focus(place)
  },
  pickOnMap(done) {
    const back = currentView()
    navigate('map')
    mapView.pick((coords) => { navigate(back); done(coords) })
  }
}

const currentView = () => {
  const v = location.hash.slice(1)
  return VIEWS.includes(v) ? v : 'map'
}

function navigate(view) {
  if (currentView() !== view) history.pushState(null, '', `#${view}`)
  showView()
}

let shown = null
function showView() {
  const view = currentView()
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== view
  for (const a of $('nav').children) {
    const active = a.dataset.view === view
    active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
  }
  if (!ctx.places.length || view === shown) return
  if (shown === 'quiz') quizView.hide()
  if (shown === 'map') mapView.cancelPick()
  shown = view
  if (view === 'map') mapView.resize()
  if (view === 'quiz') quizView.show()
  if (view === 'explore') drawExplore = renderExplore($('view-explore'), ctx)
}

function applyTheme() {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#1c1512' : '#fff6e3'
}

function applyLang() {
  document.documentElement.lang = getLang()
  document.title = t('app_name')
  labelInstall()
  $('brand-name').textContent = t('app_name')
  $('brand-tagline').textContent = t('tagline')
  $('lang-switch').textContent = t('switch_to')
  $('lang-switch').setAttribute('aria-label', t('language'))
  $('theme-toggle').setAttribute('aria-label', t('theme'))
  $('nav').setAttribute('aria-label', t('nav_label'))
  $('nav').replaceChildren(...VIEWS.map((v) =>
    h('a', { href: `#${v}`, 'data-view': v },
      h('span', { 'aria-hidden': 'true' }, ICONS[v]), h('span', {}, t(`nav_${v}`)))))
}

$('theme-toggle').addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark'
  localStorage.setItem('theme', theme)
  applyTheme()
})

$('lang-switch').addEventListener('click', () => {
  setLang(getLang() === 'ka' ? 'en' : 'ka')
  applyLang()
  mapView?.relabel()
  quizView?.relabel()
  if (currentView() === 'explore' && ctx.places.length) drawExplore = renderExplore($('view-explore'), ctx)
  showView()
})

window.addEventListener('popstate', showView)
window.addEventListener('hashchange', showView)

async function load() {
  try {
    const res = await fetch(dataUrl)
    if (!res.ok) throw new Error(res.status)
    ctx.places = toPlaces(await res.json(), import.meta.env.BASE_URL)
  } catch (e) {
    console.error(e)
    $('load-error').hidden = false
    $('load-error').replaceChildren(h('p', {}, t('load_error')),
      h('button', { class: 'btn primary', type: 'button', onclick: () => location.reload() }, t('retry')))
    return
  }
  // The map needs a visible container to size itself, even on a deep link.
  const wanted = currentView()
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== 'map'
  mapView = createMapView($('view-map'), ctx)
  quizView = createQuizView($('view-quiz'), ctx)
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== wanted
  showView()
}

applyTheme()
applyLang()
showView()
load()
