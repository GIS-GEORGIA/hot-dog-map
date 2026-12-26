import { h, toast } from './dom.js'
import { t } from '../i18n.js'
import { distanceKm } from '../geo.js'
import { getPosition, requestPosition } from '../location.js'
import { filterPlaces } from '../places.js'
import { openPlace, placeCard } from './place.js'
import { openFilters } from './filters.js'
import { openSubmission } from './community.js'

const PAGE = 24

export function renderExplore(root, ctx) {
  let limit = PAGE
  const list = h('div', { class: 'grid' })
  const count = h('p', { class: 'muted', role: 'status' })
  const more = h('button', { class: 'btn wide', type: 'button', onclick: () => { limit += PAGE; draw() } }, t('show_more'))
  const sortBtn = h('button', { class: 'chip toggle', type: 'button', onclick: async () => {
    if (ctx.sortNear) ctx.sortNear = false
    else {
      try {
        if (!getPosition()) { toast(t('locating')); await requestPosition() }
        ctx.sortNear = true
      } catch (e) { return toast(t(e.message)) }
    }
    limit = PAGE
    draw()
  } })

  function draw() {
    let items = filterPlaces(ctx.places, ctx.filters)
    const pos = getPosition()
    if (ctx.sortNear && pos) items.sort((a, b) => distanceKm(pos, a.coords) - distanceKm(pos, b.coords))
    else items.sort((a, b) => (a.season ?? 99) - (b.season ?? 99) || (a.episode ?? 99) - (b.episode ?? 99) || a.id - b.id)
    sortBtn.textContent = t(ctx.sortNear ? 'sort_near' : 'sort_episode')
    sortBtn.setAttribute('aria-pressed', String(ctx.sortNear))
    count.textContent = items.length ? t('results_count', { n: items.length }) : t('no_results')
    list.replaceChildren(...items.slice(0, limit).map((p) => placeCard(p, (x) => openPlace(x, ctx))))
    more.hidden = items.length <= limit
  }

  root.replaceChildren(h('div', { class: 'page' },
    h('div', { class: 'toolbar' },
      h('input', { type: 'search', class: 'search', placeholder: t('search'), 'aria-label': t('search'), value: ctx.filters.query,
        oninput: (e) => { ctx.filters.query = e.target.value; limit = PAGE; ctx.filtersChanged() } }),
      h('button', { class: 'btn', type: 'button', onclick: () => openFilters(ctx) }, t('filters'))),
    h('div', { class: 'chips' }, sortBtn),
    h('section', { class: 'banner' },
      h('div', {}, h('h2', {}, t('community_title')), h('p', {}, t('community_text'))),
      h('button', { class: 'btn primary', type: 'button', onclick: () => openSubmission(ctx, { type: 'place' }) }, t('suggest_place'))),
    count, list, more))
  draw()
  return draw
}
