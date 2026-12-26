// "Install app" button. Chromium browsers hand us a prompt to replay; iOS has
// no such event, so there we explain the Share menu instead.
import { h, sheet } from './dom.js'
import { t } from '../i18n.js'

export function setupInstall(button) {
  let prompt = null
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  // iPadOS reports itself as a Mac, but a Mac has no touch screen.
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

  button.hidden = standalone || !ios

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    prompt = e
    button.hidden = false
  })
  window.addEventListener('appinstalled', () => { button.hidden = true })

  button.addEventListener('click', async () => {
    if (!prompt) {
      if (ios) sheet(t('install'), t('close'), h('h2', {}, t('install')), h('p', {}, t('install_ios')))
      return
    }
    // A prompt can be used only once; the browser fires a new one if declined.
    const current = prompt
    prompt = null
    button.hidden = !ios
    await current.prompt()
  })

  return () => {
    button.replaceChildren('📲', h('span', {}, ` ${t('install_short')}`))
    button.setAttribute('aria-label', t('install'))
  }
}
