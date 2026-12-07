import { describe, expect, it } from 'vitest'
import {
  BONUS_CHANCE, DURATION, MAX_TARGETS, baseRadius, fitTargets, hitTest, lifeFor, placeTarget, pointsFor, radiusAt, spawnEvery,
} from './tangkep.js'

describe('tangkep konstanta & kurva', () => {
  it('konstanta sesuai rencana', () => {
    expect(DURATION).toBe(60)
    expect(BONUS_CHANCE).toBe(0.11)
    expect(MAX_TARGETS).toBe(6)
  })
  it('spawnEvery 0.8 di t=0 dan 0.35 di t=60', () => {
    expect(spawnEvery(0)).toBeCloseTo(0.8)
    expect(spawnEvery(60)).toBeCloseTo(0.35)
  })
  it('lifeFor 1.7 di t=0, 0.9 di t=60, bonus x0.75', () => {
    expect(lifeFor(0, false)).toBeCloseTo(1.7)
    expect(lifeFor(60, false)).toBeCloseTo(0.9)
    expect(lifeFor(0, true)).toBeCloseTo(1.275)
    expect(lifeFor(60, true)).toBeCloseTo(0.675)
  })
  it('radiusAt ngecil jadi 35% pas umurnya abis', () => {
    expect(radiusAt({ r0: 40, age: 0, life: 2 })).toBe(40)
    expect(radiusAt({ r0: 40, age: 1, life: 2 })).toBeCloseTo(40 * (1 - 0.325))
    expect(radiusAt({ r0: 40, age: 2, life: 2 })).toBeCloseTo(14)
  })
  it('baseRadius dijepit 28..48, bonus dikali 0.85', () => {
    expect(baseRadius(300, 500, false)).toBe(28)
    expect(baseRadius(1000, 800, false)).toBe(48)
    expect(baseRadius(400, 600, false)).toBeCloseTo(36)
    expect(baseRadius(400, 600, true)).toBeCloseTo(36 * 0.85)
  })
})

describe('pointsFor', () => {
  it('biasa, combo naik', () => {
    expect(pointsFor(false, 1)).toBe(1)
    expect(pointsFor(false, 5)).toBe(1)
    expect(pointsFor(false, 6)).toBe(2)
    expect(pointsFor(false, 14)).toBe(2)
    expect(pointsFor(false, 15)).toBe(3)
    expect(pointsFor(true, 1)).toBe(3)
    expect(pointsFor(true, 15)).toBe(5)
  })
})

describe('hitTest', () => {
  const t = (x, y, r0 = 30) => ({ x, y, r0, age: 0, life: 2 })
  it('-1 kalau di luar r+slop', () => {
    expect(hitTest([t(100, 100)], 100 + 41, 100)).toBe(-1)
    expect(hitTest([], 1, 1)).toBe(-1)
  })
  it('kena di r+slop', () => {
    expect(hitTest([t(100, 100)], 140, 100)).toBe(0)
    expect(hitTest([t(100, 100)], 140, 100, 0)).toBe(-1)
  })
  it('pilih yang paling atas (index terbesar) kalau tumpang', () => {
    expect(hitTest([t(100, 100), t(110, 100)], 105, 100)).toBe(1)
  })
  it('pakai radius yang udah ngecil', () => {
    const old = { x: 100, y: 100, r0: 40, age: 2, life: 2 }
    expect(hitTest([old], 100 + 14 + 10, 100)).toBe(0)
    expect(hitTest([old], 100 + 14 + 11, 100)).toBe(-1)
  })
})

describe('placeTarget', () => {
  it('di dalam batas: tepi r+8, atas 30+r', () => {
    const p0 = placeTarget([], 300, 500, 28, () => 0)
    expect(p0).toEqual({ x: 36, y: 58 })
    const p1 = placeTarget([], 300, 500, 28, () => 0.999999)
    expect(p1.x).toBeLessThanOrEqual(300 - 36)
    expect(p1.y).toBeLessThanOrEqual(500 - 36)
  })
  it('nggak numpuk: jarak > r0 + r + 6, coba lagi', () => {
    const seq = [0.5, 0.5, 0, 0]
    let i = 0
    const rand = () => seq[i++ % seq.length]
    const first = placeTarget([], 300, 500, 28, () => 0.5)
    const p = placeTarget([{ ...first, r0: 28, age: 0, life: 2 }], 300, 500, 28, rand)
    expect(p).toEqual({ x: 36, y: 58 })
  })
  it('null kalau 12 percobaan semua numpuk', () => {
    const first = placeTarget([], 300, 500, 28, () => 0.5)
    expect(placeTarget([{ ...first, r0: 28, age: 0, life: 2 }], 300, 500, 28, () => 0.5)).toBeNull()
  })
})

describe('fitTargets', () => {
  it('jepit bulatan ke arena baru', () => {
    const out = fitTargets([{ x: 290, y: 490, r0: 30, age: 0, life: 2 }], 200, 300)
    expect(out[0].x).toBe(200 - 38)
    expect(out[0].y).toBe(300 - 38)
    expect(out[0].r0).toBe(30)
  })
  it('nggak ngubah yang udah di dalam', () => {
    const t = { x: 100, y: 100, r0: 30, age: 0, life: 2 }
    expect(fitTargets([t], 300, 500)[0]).toEqual(t)
  })
})
