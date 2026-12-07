// Daftar Mini game + rekor per device (localStorage).
export const STORAGE_KEY = 'aio-mini-game'

export const GAMES = [
  {
    key: 'tumpuk', name: 'Tumpuk', emoji: '🧱', tint: '#E4F7C4',
    desc: 'Balok geser kiri-kanan, tap buat jatuhin. Yang meleset kepotong.',
    chips: ['±1–3 mnt', 'fokus'],
  },
  {
    key: 'tangkep', name: 'Tangkep', emoji: '🎯', tint: '#FFE0E6',
    desc: 'Bulatan muncul terus ngecil. Tap sebelum ilang, makin lama makin cepet.',
    chips: ['60 dtk', 'refleks'],
  },
  {
    key: 'cocokin', name: 'Cocokin', emoji: '🃏', tint: '#F3E1FF',
    desc: 'Buka kartu dua-dua, cari pasangan emojinya. Santai, nggak ada kalahnya.',
    chips: ['±1–2 mnt', 'santai'],
  },
  {
    key: 'pecahin', name: 'Pecahin', emoji: '🫧', tint: '#DCEBFF',
    desc: 'Layar penuh gelembung. Tap atau usap buat mecahin. Nggak ada skor, cuma enak.',
    chips: ['sesuka lo', 'paling chill'],
  },
  {
    key: 'gabung', name: 'Gabung', emoji: '🔢', tint: '#FFF3B8',
    desc: 'Geser semua kotak. Angka kembar nyatu jadi dobel. Bertahan selama mungkin.',
    chips: ['±3–10 mnt', 'mikir'],
  },
]

export function emptyData() {
  return { v: 1, best: { tumpuk: 0, tangkep: 0, cocokin: 0, gabung: 0 }, pecahinTotal: 0, gabung: null }
}

// Simpanan papan Gabung: 4x4, isi 0 atau pangkat 2 >= 2, skor bulat >= 0, minimal satu kotak isi.
const isTile = (v) => Number.isInteger(v) && v >= 2 && (v & (v - 1)) === 0
export function parseGabungSave(x) {
  if (!x || typeof x !== 'object') return null
  const { board, score } = x
  if (!Array.isArray(board) || board.length !== 4) return null
  let filled = 0
  for (const row of board) {
    if (!Array.isArray(row) || row.length !== 4) return null
    for (const v of row) {
      if (v === 0) continue
      if (!isTile(v)) return null
      filled += 1
    }
  }
  if (!filled || !Number.isInteger(score) || score < 0) return null
  return { board: board.map((r) => [...r]), score }
}

const num = (n) => (Number.isInteger(n) && n >= 0 ? n : 0)

export function parseData(raw) {
  let d
  try { d = JSON.parse(raw) } catch { return emptyData() }
  if (!d || typeof d !== 'object' || d.v !== 1) return emptyData()
  const b = d.best && typeof d.best === 'object' ? d.best : {}
  return {
    v: 1,
    best: { tumpuk: num(b.tumpuk), tangkep: num(b.tangkep), cocokin: num(b.cocokin), gabung: num(b.gabung) },
    pecahinTotal: num(d.pecahinTotal),
    gabung: parseGabungSave(d.gabung),
  }
}

export function loadData(storage = globalThis.localStorage) {
  try { return parseData(storage.getItem(STORAGE_KEY)) } catch { return emptyData() }
}

export function saveData(data, storage = globalThis.localStorage) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(data)) } catch { /* diem aja */ }
}

export function submitScore(data, key, score) {
  const old = data.best[key] || 0
  const better = key === 'cocokin' ? old === 0 || score < old : score > old
  const isRecord = Number.isInteger(score) && score > 0 && better
  const best = isRecord ? score : old
  return { data: { ...data, best: { ...data.best, [key]: best } }, isRecord, best }
}

export function addPecahin(data, n = 1) {
  return { ...data, pecahinTotal: data.pecahinTotal + n }
}

export function bestLabel(key, data) {
  const n = key === 'pecahin' ? data.pecahinTotal : data.best[key]
  if (!n) return ''
  const s = n.toLocaleString('id-ID')
  if (key === 'tumpuk') return `Rekor ${s} tingkat`
  if (key === 'cocokin') return `Rekor ${s} dtk`
  if (key === 'pecahin') return `${s} dipecahin`
  return `Rekor ${s}`
}
