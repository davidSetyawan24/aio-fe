/** Kalkulator margin: harga jual dari target untung (margin & markup), atau untung dari harga jual. Cuma hitungan, nggak nyimpen apa-apa. */

export const QUICK_PERCENTS = [10, 20, 25, 30, 40, 50]

const MAX_PERCENT_DIGITS = 4
const MAX_RUPIAH_DIGITS = 12

// Pembulatan ke atas per Rp1.000. Harga udah bulat ke rupiah dulu, biar sisa floating point (11000.000000000002) nggak bikin loncat seribu.
const ceilThousand = (price) => Math.ceil(price / 1000) * 1000

function quote(modal, price, percentOf) {
  const rounded = ceilThousand(price)
  return { price, profit: price - modal, rounded, roundedPct: ((rounded - modal) / percentOf(rounded)) * 100, isRound: rounded === price }
}

/**
 * Harga jual dari modal + target untung %.
 * Margin = untung dari harga jual: Modal ÷ (1 − %). ≥ 100% nggak mungkin → null.
 * Markup = untung dari modal: Modal × (1 + %).
 */
export function fromPercent(modal, pct) {
  const margin = pct < 100 ? quote(modal, Math.round(modal / (1 - pct / 100)), (rounded) => rounded) : null
  const markup = quote(modal, Math.round((modal * (100 + pct)) / 100), () => modal)
  return { margin, markup }
}

/** Untung, margin %, markup % dari modal + harga jual. Untung negatif = rugi. */
export function fromSellPrice(modal, sell) {
  const profit = sell - modal
  return { profit, marginPct: (profit / sell) * 100, markupPct: (profit / modal) * 100, loss: profit < 0 }
}

/** 66.666 → '66,7%', −20 → '−20%'. Maks 1 angka di belakang koma. */
export function pctLabel(n) {
  const r = Math.round(n * 10) / 10
  const text = Math.abs(r).toLocaleString('id-ID', { maximumFractionDigits: 1 })
  return `${r < 0 ? '−' : ''}${text}%`
}

/** Isian persen: angka + satu koma (titik dianggap koma), maks 4 digit di depan & 1 di belakang koma. */
export function cleanPercent(text) {
  const s = String(text ?? '').replace(/\./g, ',').replace(/[^\d,]/g, '')
  const comma = s.indexOf(',')
  if (comma < 0) return s.slice(0, MAX_PERCENT_DIGITS)
  const whole = s.slice(0, comma).slice(0, MAX_PERCENT_DIGITS)
  const frac = s.slice(comma + 1).replace(/,/g, '').slice(0, 1)
  return `${whole},${frac}`
}

/** '27,5' → 27.5. Kosong / cuma koma → 0. */
export function percentValue(text) {
  const n = Number(String(text ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

/** Isian rupiah: cuma digit, nol di depan dibuang, maks 12 digit. Kosong → 0. */
export function cleanRupiah(text) {
  const digits = String(text ?? '').replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_RUPIAH_DIGITS)
  return digits ? Number(digits) : 0
}
