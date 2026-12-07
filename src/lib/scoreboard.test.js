import {
  acceptTap, addPoint, cleanName, clearMatch, displayName, isStarted, loadMatch, minusPoint,
  newMatch, parseMatch, resetScores, saveMatch, STORAGE_KEY, swapSides, teamAt, undoPoint,
} from './scoreboard.js'

const fakeStorage = () => {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }
}

describe('cleanName', () => {
  it('rapihin spasi dan potong 16', () => {
    expect(cleanName('  David   &  Andre ')).toBe('David & Andre')
    expect(Array.from(cleanName('x'.repeat(20)))).toHaveLength(16)
    const e = cleanName('😀'.repeat(20))
    expect(Array.from(e)).toHaveLength(16)
    expect(/\uD83D(?![\uDC00-\uDFFF])/.test(e)).toBe(false)
  })
})

describe('newMatch / displayName / teamAt', () => {
  it('nama bawaan dan sisi', () => {
    const m = newMatch('', '')
    expect(displayName(m, 'a')).toBe('Tim A')
    expect(displayName(m, 'b')).toBe('Tim B')
    expect(newMatch('X', 'Y').left).toBe('a')
    expect(teamAt(m, 'L')).toBe('a')
    expect(teamAt(m, 'R')).toBe('b')
    const s = swapSides(addPoint(m, 'a'))
    expect(teamAt(s, 'L')).toBe('b')
    expect(s.a.score).toBe(1)
    expect(s.history).toEqual(['a'])
  })
})

describe('poin', () => {
  it('addPoint murni', () => {
    const m0 = newMatch('A', 'B')
    const before = JSON.stringify(m0)
    const m = addPoint(addPoint(addPoint(m0, 'a'), 'a'), 'b')
    expect(m.a.score).toBe(2)
    expect(m.b.score).toBe(1)
    expect(m.history).toEqual(['a', 'a', 'b'])
    expect(JSON.stringify(m0)).toBe(before)
  })

  it('minusPoint', () => {
    const m = { ...newMatch(), a: { name: '', score: 2 }, b: { name: '', score: 1 }, history: ['a', 'b', 'a'] }
    const r = minusPoint(m, 'a')
    expect(r.a.score).toBe(1)
    expect(r.history).toEqual(['a', 'b'])
    const z = newMatch()
    expect(minusPoint(z, 'a')).toBe(z)
  })

  it('undoPoint', () => {
    const m = addPoint(addPoint(newMatch(), 'a'), 'b')
    const r = undoPoint(m)
    expect(r.team).toBe('b')
    expect(r.match.b.score).toBe(0)
    const z = newMatch()
    const e = undoPoint(z)
    expect(e.team).toBeNull()
    expect(e.match).toBe(z)
  })

  it('minusPoint(b) lalu undo narik a', () => {
    let m = addPoint(addPoint(newMatch(), 'a'), 'b')
    m = minusPoint(m, 'b')
    const r = undoPoint(m)
    expect(r.team).toBe('a')
    expect(r.match.a.score).toBe(0)
  })

  it('resetScores & isStarted', () => {
    const m = swapSides(addPoint(newMatch('A', 'B'), 'a'))
    const r = resetScores(m)
    expect(r.a.score + r.b.score).toBe(0)
    expect(r.history).toEqual([])
    expect(r.a.name).toBe('A')
    expect(r.left).toBe('b')
    expect(isStarted(null)).toBe(false)
    expect(isStarted(newMatch())).toBe(false)
    expect(isStarted(m)).toBe(true)
  })

  it('acceptTap', () => {
    expect(acceptTap(1000, 1599)).toBe(false)
    expect(acceptTap(1000, 1600)).toBe(true)
  })
})

describe('parseMatch & storage', () => {
  const base = () => JSON.parse(JSON.stringify(newMatch('A', 'B')))
  const bad = (patch) => parseMatch(JSON.stringify({ ...base(), ...patch }))

  it('nolak yang rusak', () => {
    expect(parseMatch(null)).toBeNull()
    expect(parseMatch('xx')).toBeNull()
    expect(parseMatch('{}')).toBeNull()
    expect(bad({ a: { name: 'A', score: -1 } })).toBeNull()
    expect(bad({ a: { name: 'A', score: 1.5 } })).toBeNull()
    expect(bad({ left: 'c' })).toBeNull()
    expect(bad({ history: ['a', 'z'] })).toBeNull()
    expect(bad({ v: 2 })).toBeNull()
  })

  it('terima yang valid, potong nama', () => {
    expect(parseMatch(JSON.stringify(newMatch('A', 'B')))).toEqual(newMatch('A', 'B'))
    const m = bad({ a: { name: 'x'.repeat(30), score: 0 } })
    expect(Array.from(m.a.name)).toHaveLength(16)
  })

  it('load / save / clear', () => {
    const st = fakeStorage()
    expect(loadMatch(st)).toBeNull()
    const m = addPoint(newMatch('A', 'B'), 'b')
    saveMatch(m, st)
    expect(st.getItem(STORAGE_KEY)).toBe(JSON.stringify(m))
    expect(loadMatch(st)).toEqual(m)
    clearMatch(st)
    expect(loadMatch(st)).toBeNull()
  })

  it('error storage ditelen', () => {
    const boom = () => { throw new Error('x') }
    const st = { getItem: boom, setItem: boom, removeItem: boom }
    expect(() => saveMatch(newMatch(), st)).not.toThrow()
    expect(() => clearMatch(st)).not.toThrow()
    expect(loadMatch(st)).toBeNull()
  })
})
