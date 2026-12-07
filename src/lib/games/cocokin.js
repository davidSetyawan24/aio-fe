// Logika murni Cocokin: 16 kartu, 8 pasang emoji. Nggak nyentuh DOM.
export const EMOJI = ['🍜', '☕', '🏸', '🎧', '🛵', '🍕', '🌙', '🎯']

// Fisher–Yates; id = urutan posisi di papan (0..15)
export function newDeck(rand = Math.random) {
  const list = [...EMOJI, ...EMOJI]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list.map((e, id) => ({ id, e }))
}

export function isPair(a, b) {
  return a.id !== b.id && a.e === b.e
}
