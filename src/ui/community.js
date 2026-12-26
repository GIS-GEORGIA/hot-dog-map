import { h, sheet, toast } from './dom.js'
import { t, tr } from '../i18n.js'
import { requestPosition } from '../location.js'
import { buildSubmission, issueUrl } from '../submissions.js'

export function openSubmission(ctx, { type, place = null, draft = {}, photos = [] }) {
  let files = photos
  let coords = draft.coords ?? null
  const isPlace = type === 'place'
  const isPhoto = type === 'photo'
  const heading = t(isPlace ? 'suggest_place' : isPhoto ? 'submit_photo' : 'suggest_correction')

  const input = (name, label, props = {}) =>
    h('label', { class: 'field' }, h('span', {}, label), h('input', { name, value: draft[name], ...props }))

  const coordsText = h('output', { class: 'muted' })
  const showCoords = () => {
    coordsText.textContent = coords ? coords.map((n) => n.toFixed(5)).join(', ') : t('f_no_position')
  }
  showCoords()

  const details = h('textarea', { name: 'details', rows: 4, maxlength: 1200 })
  details.value = draft.details ?? ''

  const shareBtn = h('button', { class: 'btn', type: 'button', hidden: true, onclick: () => send('share') }, t('send_share'))
  const fileNames = h('span', { class: 'muted small' })
  const showFiles = () => {
    fileNames.textContent = files.map((f) => f.name).join(', ')
    shareBtn.hidden = !(files.length && navigator.canShare?.({ files }))
  }

  const collect = () => {
    const data = Object.fromEntries(new FormData(form))
    delete data.photos
    return { ...data, type, coords, placeId: place?.id, placeTitle: place && tr(place.title), photoNames: files.map((f) => f.name) }
  }

  function validate(d) {
    if (isPlace && !(d.name.trim() && coords)) return 'f_need_place'
    if (type === 'correction' && !d.details.trim()) return 'f_need_details'
    if (isPhoto && !files.length) return 'f_need_photo'
    return null
  }

  async function send(how) {
    const d = collect()
    const problem = validate(d)
    error.textContent = problem ? t(problem) : ''
    if (problem) return
    const submission = buildSubmission(d)
    if (how === 'github') {
      window.open(issueUrl(submission), '_blank', 'noopener')
      toast(t('finish_hint'))
    } else if (how === 'share') {
      await navigator.share({ title: submission.title, text: submission.body, files }).catch(() => {})
    } else {
      try {
        await navigator.clipboard.writeText(`${submission.title}\n\n${submission.body}`)
        toast(t('copied'))
      } catch {
        toast(t('copy_failed'))
      }
    }
  }

  const error = h('p', { class: 'error', role: 'alert' })

  const form = h('form', { onsubmit: (e) => { e.preventDefault(); send('github') } },
    h('h2', {}, heading),
    place && h('p', { class: 'chip accent' }, tr(place.title)),
    h('p', { class: 'notice' }, t('not_published')),
    isPlace && [
      input('name', t('f_name'), { maxlength: 120 }),
      h('div', { class: 'field' }, h('span', {}, t('f_position')), coordsText,
        h('div', { class: 'actions' },
          h('button', { class: 'btn', type: 'button', onclick: async () => {
            try { coords = await requestPosition(); showCoords() } catch (e) { toast(t(e.message)) }
          } }, t('f_use_mine')),
          h('button', { class: 'btn', type: 'button', onclick: () => {
            const saved = collect()
            dialog.close()
            ctx.pickOnMap((picked) => openSubmission(ctx, {
              type, place, photos: files, draft: { ...saved, coords: picked ?? saved.coords }
            }))
          } }, t('f_pick')))),
      h('div', { class: 'row' },
        input('season', t('f_season'), { type: 'number', min: 1, max: 20, inputmode: 'numeric' }),
        input('episode', t('f_episode'), { type: 'number', min: 1, max: 50, inputmode: 'numeric' }))
    ],
    h('label', { class: 'field' }, h('span', {}, t(isPhoto ? 'f_photo_note' : 'f_details')), details),
    input('source', t('f_source'), { maxlength: 300 }),
    h('label', { class: 'field' }, h('span', {}, t('f_photos')),
      h('input', { type: 'file', name: 'photos', accept: 'image/*', multiple: true, onchange: (e) => {
        files = [...e.target.files]
        showFiles()
      } }), fileNames),
    h('p', { class: 'muted small' }, t('attach_hint')),
    error,
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', type: 'submit' }, t('send_github')),
      shareBtn,
      h('button', { class: 'btn', type: 'button', onclick: () => send('copy') }, t('send_copy'))))

  showFiles()
  const dialog = sheet(heading, t('close'), form)
}
