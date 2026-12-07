// Logika murni Gabung: geser-gabung angka di papan 4x4. Tile { id, v, r, c }.
export const N = 4

const VEC = { L: [0, -1], R: [0, 1], U: [-1, 0], D: [1, 0] }

export function toBoard(tiles) {
  const b = Array.from({ length: N }, () => Array(N).fill(0))
  for (const t of tiles) b[t.r][t.c] = t.v
  return b
}

export function fromBoard(board) {
  const out = []
  let id = 0
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (board[r][c]) out.push({ id: ++id, v: board[r][c], r, c })
    }
  }
  return out
}

export function move(tiles, dir) {
  const [dr, dc] = VEC[dir]
  const g = Array.from({ length: N }, () => Array(N).fill(null))
  const next = tiles.map((t) => ({ ...t }))
  for (const t of next) g[t.r][t.c] = t
  const rows = [...Array(N).keys()]
  const cols = [...Array(N).keys()]
  if (dr === 1) rows.reverse()
  if (dc === 1) cols.reverse()
  const merged = new Set()
  const dead = new Set()
  const merges = []
  let moved = false
  let gained = 0
  for (const r of rows) {
    for (const c of cols) {
      const t = g[r][c]
      if (!t) continue
      let nr = r
      let nc = c
      let into = null
      for (;;) {
        const tr = nr + dr
        const tc = nc + dc
        if (tr < 0 || tr >= N || tc < 0 || tc >= N) break
        const o = g[tr][tc]
        if (!o) { nr = tr; nc = tc; continue }
        if (o.v === t.v && !merged.has(o.id)) into = o
        break
      }
      if (into) {
        g[r][c] = null
        t.r = into.r
        t.c = into.c
        into.v *= 2
        merged.add(into.id)
        dead.add(t.id)
        merges.push({ fromId: t.id, intoId: into.id })
        gained += into.v
        moved = true
      } else if (nr !== r || nc !== c) {
        g[r][c] = null
        g[nr][nc] = t
        t.r = nr
        t.c = nc
        moved = true
      }
    }
  }
  if (!moved) return { tiles: next, moved: false, gained: 0, merges: [] }
  return { tiles: next.filter((t) => !dead.has(t.id)), moved, gained, merges }
}

export function spawn(tiles, nextId, rand = Math.random) {
  const used = new Set(tiles.map((t) => t.r * N + t.c))
  const empty = []
  for (let i = 0; i < N * N; i++) if (!used.has(i)) empty.push(i)
  if (!empty.length) return null
  const cell = empty[Math.floor(rand() * empty.length)]
  return { id: nextId, v: rand() < 0.9 ? 2 : 4, r: Math.floor(cell / N), c: cell % N }
}

export function canMove(tiles) {
  if (tiles.length < N * N) return true
  const b = toBoard(tiles)
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (c + 1 < N && b[r][c] === b[r][c + 1]) return true
      if (r + 1 < N && b[r][c] === b[r + 1][c]) return true
    }
  }
  return false
}
