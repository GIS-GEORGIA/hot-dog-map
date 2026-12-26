// Tiny element builder. Data always goes in as text nodes, never as HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k === 'class') el.className = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false))
  return el
}

export function toast(message) {
  const el = document.getElementById('toast')
  el.textContent = message
  el.classList.add('show')
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => el.classList.remove('show'), 4000)
}

// Modal sheet built on <dialog>, which handles focus and Escape itself.
export function sheet(label, closeLabel, ...content) {
  const dialog = h('dialog', { class: 'sheet', 'aria-label': label },
    h('button', { class: 'sheet-close icon-btn', type: 'button', 'aria-label': closeLabel, onclick: () => dialog.close() }, '✕'),
    h('div', { class: 'sheet-body' }, content))
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close() })
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog)
  dialog.showModal()
  return dialog
}
