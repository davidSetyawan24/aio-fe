// Logika murni game Pecahin: ukuran grid, jeda ombak, warna gelembung.
export const TINTS = ['#FFE9D6', '#DCEBFF', '#F3E1FF', '#E4F7C4', '#FFE0E6', '#FFF3B8']

export function gridFor(width, height, gap = 10) {
  const cols = width < 520 ? 5 : width < 900 ? 7 : 9
  const size = Math.floor((width - gap * (cols + 1)) / cols)
  const rows = Math.max(3, Math.floor((height - gap) / (size + gap)))
  return { cols, rows, size }
}

// jarak manhattan dari gelembung asal × 45 ms
export function waveDelay(i, from, cols) {
  const d = Math.abs((i % cols) - (from % cols)) + Math.abs(Math.floor(i / cols) - Math.floor(from / cols))
  return d * 45
}

export const tintAt = (i, cols) => TINTS[(i + Math.floor(i / cols)) % TINTS.length]
