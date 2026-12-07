import { describe, it, expect } from 'vitest'
import {
  GAMES, STORAGE_KEY, emptyData, parseData, loadData, saveData, submitScore, addPecahin, bestLabel,
} from './miniGame.js'

describe('miniGame', () => {
  it('daftar game urut', () => {
    expect(STORAGE_KEY).toBe('aio-mini-game')
    expect(GAMES.map((g) => g.key)).toEqual(['tumpuk', 'tangkep', 'cocokin', 'pecahin', 'gabung'])
  })

  it('parseData rusak -> kosong', () => {
    expect(parseData(null)).toEqual(emptyData())
    expect(parseData('{rusak')).toEqual(emptyData())
    expect(parseData('{"v":2}')).toEqual(emptyData())
  })

  it('parseData bersihin angka', () => {
    const d = parseData(JSON.stringify({ v: 1, best: { tumpuk: 5, tangkep: -1, cocokin: 1.5 }, pecahinTotal: 'x' }))
    expect(d.best).toEqual({ tumpuk: 5, tangkep: 0, cocokin: 0, gabung: 0 })
    expect(d.pecahinTotal).toBe(0)
    expect(d.gabung).toBeNull()
  })

  it('skor pecahan nggak dianggep rekor', () => {
    for (const k of ['cocokin', 'tumpuk']) {
      const r = submitScore(emptyData(), k, 42.5)
      expect(r.isRecord).toBe(false)
      expect(r.best).toBe(0)
      expect(r.data.best[k]).toBe(0)
    }
  })

  it('submitScore biasa', () => {
    const d0 = Object.freeze(emptyData())
    const r1 = submitScore(d0, 'tumpuk', 7)
    expect(r1.isRecord).toBe(true)
    expect(r1.best).toBe(7)
    const r2 = submitScore(r1.data, 'tumpuk', 5)
    expect(r2.isRecord).toBe(false)
    expect(r2.best).toBe(7)
    expect(submitScore(r1.data, 'tumpuk', 0).isRecord).toBe(false)
  })

  it('submitScore cocokin makin kecil makin bagus', () => {
    const r1 = submitScore(emptyData(), 'cocokin', 40)
    expect(r1.isRecord).toBe(true)
    expect(r1.best).toBe(40)
    const r2 = submitScore(r1.data, 'cocokin', 45)
    expect(r2.isRecord).toBe(false)
    expect(r2.best).toBe(40)
    const r3 = submitScore(r2.data, 'cocokin', 38)
    expect(r3.isRecord).toBe(true)
    expect(r3.best).toBe(38)
  })

  it('submitScore nggak mutasi', () => {
    const d = Object.freeze({ ...emptyData(), best: Object.freeze({ ...emptyData().best }) })
    expect(() => submitScore(d, 'gabung', 9)).not.toThrow()
  })

  it('addPecahin', () => {
    expect(addPecahin(emptyData(), 3).pecahinTotal).toBe(3)
    expect(addPecahin(emptyData()).pecahinTotal).toBe(1)
  })

  it('bestLabel', () => {
    const d = emptyData()
    for (const g of GAMES) expect(bestLabel(g.key, d)).toBe('')
    d.best.tumpuk = 12
    d.best.tangkep = 34
    d.best.cocokin = 42
    d.best.gabung = 1234
    d.pecahinTotal = 1234
    expect(bestLabel('tumpuk', d)).toBe('Rekor 12 tingkat')
    expect(bestLabel('tangkep', d)).toBe('Rekor 34')
    expect(bestLabel('cocokin', d)).toBe('Rekor 42 dtk')
    expect(bestLabel('gabung', d)).toBe('Rekor 1.234')
    expect(bestLabel('pecahin', d)).toBe('1.234 dipecahin')
  })

  it('storage rusak aman', () => {
    const bad = { getItem() { throw new Error('x') }, setItem() { throw new Error('x') } }
    expect(loadData(bad)).toEqual(emptyData())
    expect(() => saveData(emptyData(), bad)).not.toThrow()
  })

  it('save lalu load', () => {
    const mem = {}
    const st = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v } }
    const d = submitScore(emptyData(), 'tangkep', 9).data
    saveData(d, st)
    expect(loadData(st)).toEqual(d)
  })
})
