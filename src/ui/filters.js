import { h, sheet } from './dom.js'
import { t } from '../i18n.js'
import { seasonKey } from '../places.js'
import { categoryLabel } from './place.js'

export function openFilters(ctx) {
  const { filters } = ctx
  const count = (key) => {
    const m = new Map()
    for (const p of ctx.places) m.set(key(p), (m.get(key(p)) || 0) + 1)
    return [...m]
  }
  const toggle = (set, value, label, n) => {
    const btn = h('button', { type: 'button', class: 'chip toggle', 'aria-pressed': String(set.has(value)), onclick: () => {
      set.has(value) ? set.delete(value) : set.add(value)
      btn.setAttribute('aria-pressed', String(set.has(value)))
      ctx.filtersChanged()
    } }, label, h('small', {}, ` ${n}`))
    return btn
  }
  const seasons = count(seasonKey).sort((a, b) => (a[0] === 'other') - (b[0] === 'other') || a[0] - b[0])

  const dialog = sheet(t('filters'), t('close'),
    h('h2', {}, t('filters')),
    h('h3', {}, t('seasons')),
    h('div', { class: 'chips' }, seasons.map(([k, n]) =>
      toggle(filters.seasons, k, k === 'other' ? t('season_unknown') : t('season_n', { n: k }), n))),
    h('h3', {}, t('categories')),
    h('div', { class: 'chips' }, count((p) => p.category).map(([k, n]) =>
      toggle(filters.categories, k, categoryLabel(k), n))),
    h('label', { class: 'switch' },
      h('input', { type: 'checkbox', checked: filters.photosOnly, onchange: (e) => {
        filters.photosOnly = e.target.checked
        ctx.filtersChanged()
      } }), h('span', {}, t('photos_only'))),
    h('div', { class: 'actions' },
      h('button', { class: 'btn', type: 'button', onclick: () => {
        filters.seasons.clear()
        filters.categories.clear()
        filters.photosOnly = false
        ctx.filtersChanged()
        dialog.close()
        openFilters(ctx)
      } }, t('reset')),
      h('button', { class: 'btn primary', type: 'button', onclick: () => dialog.close() }, t('apply'))))
}
