import { describe, expect, it } from 'vitest'
import { drop, moveBlock, newTower, nextBlock, rescaleTower, speedFor } from './tumpuk.js'

const W = 375
const towerWith = (top, cur, extra = {}) => ({
  width: W, baseW: 225, stack: [top], cur: { w: top.w, dir: 1, ...cur }, perfect: 0, score: 0, ...extra,
})

describe('newTower', () => {
  it('centers base block and spawns first block from the right (stack length 1 is odd)', () => {
    const t = newTower(W)
    expect(t.baseW).toBe(225)
    expect(t.stack).toEqual([{ x: 75, w: 225 }])
    expect(t.cur).toEqual({ x: 150, w: 225, dir: -1 })
    expect(t.score).toBe(0)
    expect(t.perfect).toBe(0)
  })
  it('caps base width at 320', () => {
    expect(newTower(1000).baseW).toBe(320)
  })
})

describe('nextBlock', () => {
  it('alternates sides', () => {
    expect(nextBlock([{ x: 75, w: 200 }], W)).toEqual({ x: 175, w: 200, dir: -1 })
    expect(nextBlock([{ x: 75, w: 200 }, { x: 80, w: 150 }], W)).toEqual({ x: 0, w: 150, dir: 1 })
  })
})

describe('speedFor', () => {
  it('scales with width and caps at score 45', () => {
    expect(speedFor(0, 375)).toBe(150)
    expect(speedFor(100, 375)).toBe(speedFor(45, 375))
    expect(speedFor(0, 750)).toBe(300)
  })
})

describe('moveBlock', () => {
  it('moves and bounces at both edges', () => {
    expect(moveBlock({ x: 0, w: 100, dir: 1 }, 0.1, 100, W).x).toBe(10)
    expect(moveBlock({ x: 270, w: 100, dir: 1 }, 0.1, 100, W)).toEqual({ x: 275, w: 100, dir: -1 })
    expect(moveBlock({ x: 5, w: 100, dir: -1 }, 0.1, 100, W)).toEqual({ x: 0, w: 100, dir: 1 })
  })
})

describe('drop', () => {
  it('perfect within tolerance keeps full width', () => {
    const { tower, outcome, fallen } = drop(towerWith({ x: 100, w: 100 }, { x: 102 }))
    expect(outcome).toBe('perfect')
    expect(fallen).toEqual([])
    expect(tower.stack[1]).toEqual({ x: 100, w: 100 })
    expect(tower.perfect).toBe(1)
    expect(tower.score).toBe(1)
    expect(tower.cur).not.toBeNull()
  })
  it('cuts the overhang on the right', () => {
    const { tower, outcome, fallen } = drop(towerWith({ x: 100, w: 100 }, { x: 130 }))
    expect(outcome).toBe('cut')
    expect(fallen).toEqual([{ x: 200, w: 30 }])
    expect(tower.stack[1]).toEqual({ x: 130, w: 70 })
    expect(tower.cur.w).toBe(70)
    expect(tower.perfect).toBe(0)
    expect(tower.score).toBe(1)
  })
  it('cuts the overhang on the left', () => {
    const { tower, fallen } = drop(towerWith({ x: 100, w: 100 }, { x: 70 }))
    expect(fallen).toEqual([{ x: 70, w: 30 }])
    expect(tower.stack[1]).toEqual({ x: 100, w: 70 })
  })
  it('miss ends the tower without scoring', () => {
    const t = towerWith({ x: 200, w: 100 }, { x: 0, w: 100 }, { score: 4 })
    const { tower, outcome, fallen } = drop(t)
    expect(outcome).toBe('miss')
    expect(tower.cur).toBeNull()
    expect(tower.score).toBe(4)
    expect(fallen).toEqual([{ x: 0, w: 100, dir: 1 }].map(({ x, w }) => ({ x, w })))
    expect(tower.stack).toHaveLength(1)
  })
  it('3 perfects in a row widen a narrow block but never past baseW', () => {
    let t = towerWith({ x: 100, w: 100 }, { x: 100 })
    const widths = []
    for (let i = 0; i < 12; i++) {
      t = { ...t, cur: { ...t.cur, x: t.stack[t.stack.length - 1].x } }
      t = drop(t).tower
      widths.push(t.stack[t.stack.length - 1].w)
    }
    expect(widths[0]).toBe(100)
    expect(widths[1]).toBe(100)
    expect(widths[2]).toBeGreaterThan(100)
    expect(Math.max(...widths)).toBeLessThanOrEqual(225)
    expect(widths[widths.length - 1]).toBe(225)
  })
  it('does not mutate the input tower', () => {
    const t = towerWith({ x: 100, w: 100 }, { x: 130 })
    drop(t)
    expect(t.stack).toHaveLength(1)
    expect(t.score).toBe(0)
  })
})

describe('rescaleTower', () => {
  it('scales every x/w/baseW/width', () => {
    const t = towerWith({ x: 100, w: 100 }, { x: 30, w: 100 }, { score: 2 })
    const r = rescaleTower(t, 750)
    expect(r.width).toBe(750)
    expect(r.baseW).toBe(450)
    expect(r.stack).toEqual([{ x: 200, w: 200 }])
    expect(r.cur).toEqual({ x: 60, w: 200, dir: 1 })
    expect(r.score).toBe(2)
  })
  it('keeps a null cur', () => {
    expect(rescaleTower({ ...towerWith({ x: 1, w: 2 }, {}), cur: null }, 750).cur).toBeNull()
  })
})
