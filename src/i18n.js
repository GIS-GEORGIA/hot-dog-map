import ka from './i18n/ka.json'
import en from './i18n/en.json'

export const dict = { ka, en }
let lang = localStorage.getItem('lang') === 'en' ? 'en' : 'ka'

export const getLang = () => lang
export function setLang(next) {
  lang = next
  localStorage.setItem('lang', next)
}

// {name} placeholders accept strings or { ka, en } pairs.
export function t(key, params = {}) {
  return (dict[lang][key] ?? key).replace(/\{(\w+)\}/g, (_, k) => {
    const v = params[k]
    return v?.[lang] ?? v ?? ''
  })
}
export const tr = (pair) => pair[lang] || pair.ka
