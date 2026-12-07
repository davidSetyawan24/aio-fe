// Logika murni Tangkep: bulatan muncul, ngecil, di-tap. Nggak nyentuh DOM.
export const DURATION = 60
export const BONUS_CHANCE = 0.11
export const MAX_TARGETS = 6

export const spawnEvery = (t) => 0.8 - 0.45 * (t / DURATION)
export const lifeFor = (t, bonus) => (1.7 - 0.8 * (t / DURATION)) * (bonus ? 0.75 : 1)
export const radiusAt = (target) => target.r0 * (1 - 0.65 * target.age / target.life)

export function baseRadius(W, H, bonus) {
  const r = Math.max(28, Math.min(48, Math.min(W, H) * 0.09))
  return bonus ? r * 0.85 : r
}

// combo = SETELAH ditambah
export function pointsFor(bonus, combo) {
  return (bonus ? 3 : 1) + (combo >= 15 ? 2 : combo >= 6 ? 1 : 0)
}

// index bulatan yang kena (cek dari belakang = paling atas), -1 kalau nggak ada
export function hitTest(targets, x, y, slop = 10) {
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i]
    if (Math.hypot(t.x - x, t.y - y) <= radiusAt(t) + slop) return i
  }
  return -1
}

export function placeTarget(targets, W, H, r, rand = Math.random) {
  const pad = r + 8
  const top = 30 + r
  for (let k = 0; k < 12; k++) {
    const x = pad + rand() * (W - 2 * pad)
    const y = top + rand() * (H - pad - top)
    if (targets.every((t) => Math.hypot(t.x - x, t.y - y) > t.r0 + r + 6)) return { x, y }
  }
  return null
}

// arena berubah ukuran: bulatan yang ada dijepit masuk
export function fitTargets(targets, W, H) {
  return targets.map((t) => {
    const lo = t.r0 + 8
    const x = Math.max(lo, Math.min(W - lo, t.x))
    const y = Math.max(30 + t.r0, Math.min(H - lo, t.y))
    return x === t.x && y === t.y ? t : { ...t, x, y }
  })
}
