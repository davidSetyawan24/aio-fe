// Aturan skor Papan skor: fungsi murni + simpen di device.
export const STORAGE_KEY = 'aio-papan-skor'
export const NAME_MAX = 16
export const TAP_GAP_MS = 600

const isTeam = (t) => t === 'a' || t === 'b'

export function cleanName(text) {
  const t = String(text ?? '').trim().replace(/\s+/g, ' ')
  return Array.from(t).slice(0, NAME_MAX).join('')
}

export function newMatch(nameA = '', nameB = '') {
  return {
    v: 1,
    a: { name: cleanName(nameA), score: 0 },
    b: { name: cleanName(nameB), score: 0 },
    left: 'a',
    history: [],
  }
}

export function displayName(match, team) {
  return match[team].name || (team === 'a' ? 'Tim A' : 'Tim B')
}

export function teamAt(match, side) {
  const other = match.left === 'a' ? 'b' : 'a'
  return side === 'L' ? match.left : other
}

function withScore(match, team, delta, history) {
  return { ...match, [team]: { ...match[team], score: match[team].score + delta }, history }
}

export function addPoint(match, team) {
  return withScore(match, team, 1, [...match.history, team])
}

export function minusPoint(match, team) {
  if (match[team].score <= 0) return match
  const history = [...match.history]
  const i = history.lastIndexOf(team)
  if (i >= 0) history.splice(i, 1)
  return withScore(match, team, -1, history)
}

export function undoPoint(match) {
  if (match.history.length === 0) return { match, team: null }
  const history = match.history.slice(0, -1)
  const team = match.history[match.history.length - 1]
  return { match: withScore(match, team, -1, history), team }
}

export function swapSides(match) {
  return { ...match, left: match.left === 'a' ? 'b' : 'a' }
}

export function resetScores(match) {
  return { ...match, a: { ...match.a, score: 0 }, b: { ...match.b, score: 0 }, history: [] }
}

export function isStarted(match) {
  return !!match && match.a.score + match.b.score > 0
}

export function acceptTap(lastAt, now) {
  return now - lastAt >= TAP_GAP_MS
}

export function parseMatch(raw) {
  let d
  try { d = JSON.parse(raw) } catch { return null }
  if (!d || typeof d !== 'object' || d.v !== 1) return null
  const side = (s) => {
    if (!s || typeof s.name !== 'string' || !Number.isInteger(s.score) || s.score < 0) return null
    return { name: cleanName(s.name), score: s.score }
  }
  const a = side(d.a)
  const b = side(d.b)
  if (!a || !b || !isTeam(d.left)) return null
  if (!Array.isArray(d.history) || !d.history.every(isTeam)) return null
  return { v: 1, a, b, left: d.left, history: [...d.history] }
}

export function loadMatch(storage = localStorage) {
  try { return parseMatch(storage.getItem(STORAGE_KEY)) } catch { return null }
}

export function saveMatch(match, storage = localStorage) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(match)) } catch { /* mode privat / penuh */ }
}

export function clearMatch(storage = localStorage) {
  try { storage.removeItem(STORAGE_KEY) } catch { /* diabaikan */ }
}
