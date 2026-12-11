const paused = 'plotmark.forest-motion-paused'

export function motionPaused() {
  try {
    return localStorage.getItem(paused) === '1'
  } catch {
    return false
  }
}

export function saveMotionPaused(value: boolean) {
  try {
    localStorage.setItem(paused, value ? '1' : '0')
  } catch {
    // Viewing preferences are optional when browser storage is restricted.
  }
}
