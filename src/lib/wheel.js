// Aturan pilihan, acak adil, dan geometri roda. Sudut dihitung searah jarum jam dari jam 12.
export const MAX_OPTIONS = 30
export const MIN_OPTIONS = 2
export const MAX_LEN = 40
export const TINTS = ['#FFE9D6', '#DCEBFF', '#F3E1FF', '#E4F7C4', '#FFE0E6', '#FFF3B8']
export const HINT_DEFAULT = 'Bisa juga tempel daftar, satu baris satu pilihan.'

const cryptoUint32 = () => crypto.getRandomValues(new Uint32Array(1))[0]

/** Rapihin satu pilihan: spasi beruntun jadi satu, maksimal 40 huruf. */
export function cleanOption(text) {
  return Array.from(String(text ?? '').trim().replace(/\s+/g, ' ')).slice(0, MAX_LEN).join('')
}

/** Tempelan daftar → satu teks per baris (yang kosong dibuang sama addOptions). */
export function splitPasted(text) {
  return String(text ?? '').split(/\r?\n/)
}

/** Tambah banyak pilihan sekaligus tanpa ngubah array lama. */
export function addOptions(items, texts) {
  const next = [...items]
  const seen = new Set(next.map((i) => i.text.toLowerCase()))
  let id = next.reduce((m, i) => Math.max(m, i.id), 0)
  let added = 0
  let dup = 0
  let full = false
  for (const raw of texts) {
    const text = cleanOption(raw)
    if (!text) continue
    if (next.length >= MAX_OPTIONS) { full = true; break }
    const key = text.toLowerCase()
    if (seen.has(key)) { dup++; continue }
    seen.add(key)
    id += 1
    next.push({ id, text, out: false })
    added++
  }
  return { items: next, added, dup, full }
}

/** Kalimat bantuan di bawah kolom tambah. */
export function addHint({ added, dup, full }, total) {
  if (full) return { text: `Maksimal ${MAX_OPTIONS} pilihan, biar tulisannya masih kebaca.`, bad: true }
  if (dup && !added) return { text: 'Udah ada di list.', bad: true }
  if (dup) return { text: `${added} masuk, ${dup} udah ada.`, bad: false }
  if (total < MIN_OPTIONS) return { text: 'Minimal 2 pilihan biar bisa diputer.', bad: false }
  return { text: HINT_DEFAULT, bad: false }
}

/** Warna potongan; potongan terakhir nggak boleh sewarna potongan pertama. */
export function segmentTint(i, n) {
  if (n > 1 && i === n - 1 && i % TINTS.length === 0) return TINTS[2]
  return TINTS[i % TINTS.length]
}

/** Indeks acak 0..n−1 tanpa bias modulo (rejection sampling). */
export function randomIndex(n, rng = cryptoUint32) {
  const limit = Math.floor(2 ** 32 / n) * n
  let v = rng()
  while (v >= limit) v = rng()
  return v % n
}

/** Geser acak di dalam potongan, −0,35..0,35 bagian potongan. */
export function randomJitter(rng = cryptoUint32) {
  return (rng() / 2 ** 32 - 0.5) * 0.7
}

const mod = (x, m) => ((x % m) + m) % m

/** Sudut akhir (> from) supaya jarum di atas nunjuk potongan `index`. */
export function stopRotation(from, n, index, jitter, turns = 6) {
  const a = 360 / n
  const target = (index + 0.5 + jitter) * a
  return from + 360 * turns + mod(-target - from, 360)
}

/** Potongan yang lagi di bawah jarum untuk roda yang diputer `rotation` derajat. */
export function segmentAt(rotation, n) {
  const a = 360 / n
  return Math.min(n - 1, Math.floor(mod(-rotation, 360) / a))
}

/** Ukuran font + teks yang muat di potongan. */
export function labelFit(text, n) {
  const base = n <= 6 ? 17 : n <= 10 ? 15 : n <= 16 ? 12.5 : n <= 22 ? 10.5 : 9
  const chars = Array.from(text)
  const len = Math.max(1, chars.length)
  const size = Math.max(base * 0.7, Math.min(base, 122 / (len * 0.56)))
  const max = Math.floor(122 / (size * 0.56) + 0.01)
  return { size, text: chars.length > max ? chars.slice(0, max - 1).join('') + '…' : text }
}

/** Path SVG satu potongan roda. */
export function wedgePath(i, n, cx = 200, cy = 200, r = 186) {
  const a = 360 / n
  const pt = (deg) => {
    const t = (deg * Math.PI) / 180
    return `${+(cx + r * Math.sin(t)).toFixed(3)} ${+(cy - r * Math.cos(t)).toFixed(3)}`
  }
  const large = a > 180 ? 1 : 0
  return `M${cx} ${cy} L${pt(i * a)} A${r} ${r} 0 ${large} 1 ${pt((i + 1) * a)} Z`
}

export function easeOutQuart(t) {
  return 1 - (1 - t) ** 4
}
