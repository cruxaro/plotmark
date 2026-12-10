const visited = 'plotmark.forest-visited'
const paused = 'plotmark.forest-motion-paused'

export function forestPreference(preference: 'visited' | 'paused') {
  try {
    return (
      localStorage.getItem(preference === 'visited' ? visited : paused) === '1'
    )
  } catch {
    return false
  }
}

export function saveForestPreference(
  preference: 'visited' | 'paused',
  value: boolean,
) {
  try {
    localStorage.setItem(
      preference === 'visited' ? visited : paused,
      value ? '1' : '0',
    )
  } catch {
    // Viewing preferences are optional when browser storage is restricted.
  }
}
