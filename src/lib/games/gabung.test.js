import { describe, expect, it } from 'vitest'
import { N, canMove, fromBoard, move, spawn, toBoard } from './gabung.js'
import { parseGabungSave } from '../miniGame.js'

const row = (r) => fromBoard([r, [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]])
const rowOut = (res) => toBoard(res.tiles)[0]

describe('gabung move', () => {
  it('N is 4', () => expect(N).toBe(4))

  it('[2,2,2,2] left -> [4,4,0,0], gained 8', () => {
    const r = move(row([2, 2, 2, 2]), 'L')
    expect(rowOut(r)).toEqual([4, 4, 0, 0])
    expect(r.gained).toBe(8)
    expect(r.moved).toBe(true)
    expect(r.merges).toHaveLength(2)
  })

  it('[2,2,4,0] left -> [4,4,0,0] (hasil gabung nggak ikut gabung lagi)', () => {
    const r = move(row([2, 2, 4, 0]), 'L')
    expect(rowOut(r)).toEqual([4, 4, 0, 0])
    expect(r.gained).toBe(4)
  })

  it('[4,0,0,4] right -> [0,0,0,8]', () => {
    const r = move(row([4, 0, 0, 4]), 'R')
    expect(rowOut(r)).toEqual([0, 0, 0, 8])
    expect(r.gained).toBe(8)
  })

  it('merge reports ids: moving tile merges into the tile nearer the destination', () => {
    const tiles = row([2, 2, 0, 0])
    const r = move(tiles, 'L')
    expect(r.merges).toEqual([{ fromId: tiles[1].id, intoId: tiles[0].id }])
    expect(r.tiles).toHaveLength(1)
    expect(r.tiles[0].id).toBe(tiles[0].id)
    expect(r.tiles[0].v).toBe(4)
  })

  it('unchanged move -> moved false, nothing gained', () => {
    const r = move(row([2, 4, 8, 16]), 'L')
    expect(r.moved).toBe(false)
    expect(r.gained).toBe(0)
    expect(r.merges).toEqual([])
    expect(toBoard(r.tiles)).toEqual(toBoard(row([2, 4, 8, 16])))
  })

  it('slide without merge counts as moved', () => {
    const r = move(row([0, 0, 0, 2]), 'L')
    expect(rowOut(r)).toEqual([2, 0, 0, 0])
    expect(r.moved).toBe(true)
    expect(r.gained).toBe(0)
  })

  it('up and down', () => {
    const b = [[2, 0, 0, 0], [2, 0, 0, 0], [0, 0, 0, 0], [4, 0, 0, 0]]
    const up = move(fromBoard(b), 'U')
    expect(toBoard(up.tiles).map((r) => r[0])).toEqual([4, 4, 0, 0])
    const down = move(fromBoard(b), 'D')
    expect(toBoard(down.tiles).map((r) => r[0])).toEqual([0, 0, 4, 4])
    expect(down.gained).toBe(4)
  })

  it('does not mutate the input', () => {
    const tiles = row([2, 2, 0, 4])
    const snap = JSON.stringify(tiles)
    move(tiles, 'L')
    expect(JSON.stringify(tiles)).toBe(snap)
  })
})

describe('gabung helpers', () => {
  it('canMove: full board without twins -> false; with twins -> true; with a gap -> true', () => {
    const full = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]
    expect(canMove(fromBoard(full))).toBe(false)
    const twin = full.map((r) => [...r])
    twin[3][3] = 4 // kembar sama kotak di atasnya (2,3)
    expect(canMove(fromBoard(twin))).toBe(true)
    const gap = full.map((r) => [...r])
    gap[1][1] = 0
    expect(canMove(fromBoard(gap))).toBe(true)
  })

  it('spawn on a full board -> null', () => {
    expect(spawn(fromBoard([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]), 99)).toBeNull()
  })

  it('spawn picks an empty cell, 2 below 0.9 and 4 above, with the given id', () => {
    const tiles = fromBoard([[2, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 0]])
    const a = spawn(tiles, 77, () => 0.5)
    expect(a).toMatchObject({ id: 77, v: 2, r: 3, c: 3 })
    expect(spawn(tiles, 78, () => 0.95).v).toBe(4)
  })

  it('toBoard(fromBoard(b)) = b', () => {
    const b = [[2, 0, 4, 0], [0, 8, 0, 0], [0, 0, 0, 16], [32, 0, 0, 0]]
    expect(toBoard(fromBoard(b))).toEqual(b)
  })

  it('fromBoard gives unique ids', () => {
    const ids = fromBoard([[2, 2, 2, 2], [2, 2, 2, 2], [0, 0, 0, 0], [0, 0, 0, 0]]).map((t) => t.id)
    expect(new Set(ids).size).toBe(8)
  })
})

describe('parseGabungSave', () => {
  const ok = { board: [[2, 0, 0, 0], [0, 4, 0, 0], [0, 0, 0, 0], [0, 0, 0, 1024]], score: 12 }
  it('accepts a valid save', () => expect(parseGabungSave(ok)).toEqual(ok))
  it('rejects 3x4, value 3, negative score, empty board, non-integer score, non-object', () => {
    expect(parseGabungSave({ ...ok, board: ok.board.slice(0, 3) })).toBeNull()
    expect(parseGabungSave({ ...ok, board: ok.board.map((r, i) => (i ? r : [2, 0, 0])) })).toBeNull()
    expect(parseGabungSave({ ...ok, board: [[3, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] })).toBeNull()
    expect(parseGabungSave({ ...ok, board: [[1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 2]] })).toBeNull()
    expect(parseGabungSave({ ...ok, score: -1 })).toBeNull()
    expect(parseGabungSave({ ...ok, score: 1.5 })).toBeNull()
    expect(parseGabungSave({ ...ok, board: Array.from({ length: 4 }, () => [0, 0, 0, 0]) })).toBeNull()
    expect(parseGabungSave(null)).toBeNull()
    expect(parseGabungSave('x')).toBeNull()
  })
})
