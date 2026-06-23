// Local, browser-only application log — no server, persisted via localStorage.
const STORAGE_KEY = 'jobmailai_applications'

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [] }
  catch { return [] }
}

function save(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
}

export function getApplications() {
  return load().sort((a, b) => b.dateApplied.localeCompare(a.dateApplied))
}

export function addApplication({ company, role, atsScore }) {
  const list = load()
  const entry = {
    id: crypto.randomUUID(),
    company: company || 'Unknown Company',
    role: role || 'Unknown Role',
    atsScore: typeof atsScore === 'number' ? atsScore : null,
    dateApplied: new Date().toISOString().slice(0, 10),
    followUpDate: '',
    status: 'Applied',
  }
  list.push(entry)
  save(list)
  return entry
}

export function updateApplication(id, patch) {
  save(load().map(a => a.id === id ? { ...a, ...patch } : a))
}

export function deleteApplication(id) {
  save(load().filter(a => a.id !== id))
}
