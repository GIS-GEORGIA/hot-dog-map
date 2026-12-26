import { h, toast } from './dom.js'
import { t, tr } from '../i18n.js'
import { getPosition, requestPosition } from '../location.js'
import { DIFFICULTIES, ROUND_LENGTH, generateRound, newSession, scoreAnswer } from '../quiz/engine.js'
import { L, createMap, hotdogIcon, letterIcon } from '../map.js'
import { openPlace, episodeLabel } from './place.js'

export function createQuizView(root, ctx) {
  let difficulty = 'medium'
  let timed = true
  let game = null // { questions, index, session, answered, deadline }
  let timer = null
  let miniMap = null
  let visible = false

  function cleanup() {
    clearInterval(timer)
    timer = null
    miniMap?.remove()
    miniMap = null
  }

  function render() {
    cleanup()
    if (!visible) return
    if (!game) return renderSetup()
    if (game.index >= game.questions.length) return renderResults()
    renderQuestion()
  }

  function start() {
    game = {
      questions: generateRound(ctx.places, { difficulty, userPosition: getPosition() }),
      index: 0, session: newSession(), answered: null, deadline: null, difficulty, timed
    }
    render()
  }

  function renderSetup() {
    const levels = h('div', { class: 'segmented', role: 'group', 'aria-label': t('difficulty') },
      Object.keys(DIFFICULTIES).map((key) => h('button', { type: 'button', 'aria-pressed': String(key === difficulty), onclick: () => { difficulty = key; render() } }, t(key))))
    root.replaceChildren(h('div', { class: 'page narrow' },
      h('section', { class: 'quiz-hero' },
        h('span', { class: 'hero-emoji', 'aria-hidden': 'true' }, '🌭'),
        h('h2', {}, t('quiz_title')),
        h('p', {}, t('quiz_intro', { n: ROUND_LENGTH }))),
      h('h3', {}, t('difficulty')), levels,
      h('label', { class: 'switch' },
        h('input', { type: 'checkbox', checked: timed, onchange: (e) => { timed = e.target.checked } }),
        h('span', {}, t('timer', { n: DIFFICULTIES[difficulty].seconds }))),
      getPosition()
        ? h('p', { class: 'muted' }, t('nearest_on'))
        : h('div', { class: 'notice' }, h('p', {}, t('nearest_off')),
            h('button', { class: 'btn', type: 'button', onclick: async () => {
              try { await requestPosition(); render() } catch (e) { toast(t(e.message)) }
            } }, t('locate'))),
      h('button', { class: 'btn primary wide big', type: 'button', onclick: start }, t('start'))))
  }

  const stat = (label, value) => h('div', { class: 'stat' }, h('strong', {}, String(value)), h('span', {}, label))

  function answer(id) {
    if (game.answered) return
    const q = game.questions[game.index]
    const correct = id === q.correctId
    const secondsLeft = game.deadline ? Math.max(0, Math.ceil((game.deadline - Date.now()) / 1000)) : 0
    const { session, gained } = scoreAnswer(game.session, correct, { difficulty: game.difficulty, secondsLeft })
    game.session = session
    game.answered = { id, correct, gained }
    render()
  }

  function renderQuestion() {
    const q = game.questions[game.index]
    const done = game.answered
    const place = ctx.places.find((p) => p.id === q.subjectId)
    const mapEl = q.map && h('div', { class: 'quiz-map' })

    const options = h('div', { class: `options ${q.map?.pins ? 'letters' : ''}` }, q.options.map((o) => {
      const state = !done ? '' : o.id === q.correctId ? 'right' : o.id === done.id ? 'wrong' : 'dim'
      return h('button', { type: 'button', class: `option ${state}`, disabled: Boolean(done), onclick: () => answer(o.id) },
        tr(o.label), state === 'right' && h('span', { 'aria-hidden': 'true' }, ' ✓'), state === 'wrong' && h('span', { 'aria-hidden': 'true' }, ' ✗'))
    }))

    const timeBar = game.timed && !done && h('div', { class: 'timebar', role: 'timer', 'aria-label': t('time_left') }, h('i', {}), h('b', {}))

    const feedback = done && h('section', { class: `feedback ${done.correct ? 'good' : 'bad'}`, role: 'status' },
      h('h3', {}, done.correct ? `${t('correct')} +${done.gained} ${t('xp')}` : t(done.id == null ? 'timeout' : 'wrong')),
      h('p', {}, t(q.explainKey, q.params)),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', type: 'button', onclick: () => openPlace(place, ctx) }, t('see_place')),
        h('button', { class: 'btn primary', type: 'button', onclick: () => {
          game.index++
          game.answered = null
          game.deadline = null
          render()
          root.scrollTop = 0
        } }, t(game.index + 1 < game.questions.length ? 'next' : 'finish'))))

    root.replaceChildren(h('div', { class: 'page narrow' },
      h('div', { class: 'quiz-head' },
        h('span', {}, t('progress', { n: game.index + 1, total: game.questions.length })),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { game = null; render() } }, t('quit'))),
      h('div', { class: 'stats' }, stat(t('score'), game.session.score), stat(t('xp'), game.session.xp), stat(t('streak'), `🔥 ${game.session.streak}`)),
      timeBar,
      h('h2', { class: 'prompt' }, t(q.promptKey, q.params)),
      q.photo && h('img', { class: 'quiz-photo', src: q.photo, alt: '' }),
      q.clue && h('div', { class: 'clue' },
        h('span', { class: 'chip accent' }, episodeLabel(q.clue)),
        q.clue.text && h('blockquote', {}, tr(q.clue.text))),
      mapEl,
      options,
      feedback))

    if (mapEl) drawQuizMap(mapEl, q, done)
    if (done) root.querySelector('.feedback').scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    else if (game.timed) runTimer(timeBar)
  }

  function drawQuizMap(el, q, done) {
    miniMap = createMap(el)
    L.control.zoom({ position: 'topright' }).addTo(miniMap)
    if (q.map.marker) {
      miniMap.setView(q.map.marker, q.map.zoom)
      L.marker(q.map.marker, { icon: hotdogIcon(), keyboard: false }).addTo(miniMap)
      return
    }
    for (const pin of q.map.pins) {
      const state = !done ? '' : pin.id === q.correctId ? 'right' : pin.id === done.id ? 'wrong' : 'dim'
      L.marker(pin.coords, { icon: letterIcon(pin.letter, state), title: pin.letter, alt: pin.letter })
        .on('click', () => answer(pin.id)).addTo(miniMap)
    }
    miniMap.fitBounds(q.map.pins.map((p) => p.coords), { padding: [50, 50] })
  }

  // The deadline survives tab switches and language changes.
  function runTimer(bar) {
    const total = DIFFICULTIES[game.difficulty].seconds
    game.deadline ??= Date.now() + total * 1000
    const tick = () => {
      const left = Math.max(0, (game.deadline - Date.now()) / 1000)
      bar.firstChild.style.width = `${(left / total) * 100}%`
      bar.lastChild.textContent = Math.ceil(left)
      bar.classList.toggle('low', left <= 5)
      if (left <= 0) answer(null)
    }
    timer = setInterval(tick, 200)
    tick()
  }

  function renderResults() {
    const { session, questions } = game
    const ratio = session.score / questions.length
    root.replaceChildren(h('div', { class: 'page narrow' },
      h('section', { class: 'quiz-hero result' },
        h('span', { class: 'hero-emoji', 'aria-hidden': 'true' }, ratio >= 0.8 ? '🏆' : '🌭'),
        h('h2', {}, t('results')),
        h('p', { class: 'big-score' }, `${session.score} / ${questions.length}`),
        h('p', {}, t(ratio >= 0.8 ? 'verdict_high' : ratio >= 0.5 ? 'verdict_mid' : 'verdict_low'))),
      h('div', { class: 'stats' }, stat(t('xp'), session.xp), stat(t('best_streak'), session.bestStreak), stat(t('difficulty'), t(game.difficulty))),
      h('div', { class: 'dots', 'aria-hidden': 'true' }, session.answers.map((ok) => h('i', { class: ok ? 'good' : 'bad' }))),
      h('button', { class: 'btn primary wide big', type: 'button', onclick: start }, t('replay')),
      h('button', { class: 'btn wide', type: 'button', onclick: () => { game = null; render() } }, t('change_level'))))
  }

  return {
    show() { visible = true; render() },
    hide() { visible = false; cleanup() },
    relabel: render
  }
}
