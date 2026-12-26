// The position is requested only from a user action and never leaves the page
// unless the visitor puts it into their own submission.
let position = null
const listeners = new Set()

export const getPosition = () => position
export const onPosition = (fn) => listeners.add(fn)

export function requestPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('loc_failed'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        position = [coords.latitude, coords.longitude]
        listeners.forEach((fn) => fn(position))
        resolve(position)
      },
      (err) => reject(new Error(err.code === 1 ? 'loc_denied' : 'loc_failed')),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    )
  })
}
