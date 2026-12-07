import { describe, expect, it } from 'vitest'
import { TINTS, gridFor, tintAt, waveDelay } from './pecahin.js'

describe('pecahin lib', () => {
  it('gridFor picks 5/7/9 columns by width', () => {
    expect(gridFor(390, 700).cols).toBe(5)
    expect(gridFor(519, 700).cols).toBe(5)
    expect(gridFor(520, 700).cols).toBe(7)
    expect(gridFor(800, 600).cols).toBe(7)
    expect(gridFor(900, 700).cols).toBe(9)
    expect(gridFor(1000, 700).cols).toBe(9)
  })

  it('gridFor size and rows follow the formula', () => {
    const g = gridFor(390, 700)
    expect(g.size).toBe(Math.floor((390 - 10 * 6) / 5))
    expect(g.rows).toBe(Math.max(3, Math.floor((700 - 10) / (g.size + 10))))
  })

  it('rows never below 3', () => {
    expect(gridFor(390, 50).rows).toBe(3)
  })

  it('waveDelay is 0 at origin and grows 45 ms per manhattan step', () => {
    expect(waveDelay(7, 7, 5)).toBe(0)
    expect(waveDelay(8, 7, 5)).toBe(45)
    expect(waveDelay(12, 7, 5)).toBe(45)
    expect(waveDelay(13, 7, 5)).toBe(90)
    expect(waveDelay(0, 7, 5)).toBe(3 * 45)
  })

  it('tintAt cycles through TINTS with a row offset', () => {
    expect(TINTS).toHaveLength(6)
    expect(tintAt(0, 5)).toBe(TINTS[0])
    expect(tintAt(5, 5)).toBe(TINTS[(5 + 1) % 6])
    expect(tintAt(11, 5)).toBe(TINTS[(11 + 2) % 6])
  })
})
