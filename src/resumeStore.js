// Persists the parsed resume text across sessions so it only needs uploading once.
const STORAGE_KEY = 'jobmailai_resume'

export function getSavedResume() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null }
  catch { return null }
}

export function saveResume({ name, text }) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, text }))
}

export function clearSavedResume() {
  localStorage.removeItem(STORAGE_KEY)
}
