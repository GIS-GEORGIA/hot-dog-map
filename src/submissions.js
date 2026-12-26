// Community submissions. There is no backend: a submission is only text the
// visitor sends on themselves (GitHub issue, share sheet or clipboard).
// A future backend plugs in by replacing `issueUrl` with a POST of the draft.
export const REPO_ISSUES = 'https://github.com/GIS-GEORGIA/hot-dog-map/issues/new'
const MAX_URL_DETAILS = 1500

export function buildSubmission(draft) {
  const titles = { place: 'New place', correction: 'Correction', photo: 'Photo' }
  const name = draft.name?.trim() || draft.placeTitle || ''
  const lines = [
    `Type: ${titles[draft.type]}`,
    draft.placeId != null && `Place: #${draft.placeId} ${draft.placeTitle}`,
    draft.name?.trim() && `Name: ${draft.name.trim()}`,
    draft.coords && `Coordinates (lat, lng): ${draft.coords.map((n) => n.toFixed(6)).join(', ')}`,
    draft.season && `Season: ${draft.season}`,
    draft.episode && `Episode: ${draft.episode}`,
    draft.source?.trim() && `Source: ${draft.source.trim()}`,
    draft.details?.trim() && `\n${draft.details.trim()}`,
    draft.photoNames?.length && `\nPhotos to attach: ${draft.photoNames.join(', ')}`
  ].filter(Boolean)
  return { title: `[${titles[draft.type]}] ${name}`.trim(), body: lines.join('\n') }
}

export function issueUrl({ title, body }) {
  const params = new URLSearchParams({ title, body: body.slice(0, MAX_URL_DETAILS) })
  return `${REPO_ISSUES}?${params}`
}
