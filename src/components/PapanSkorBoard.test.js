import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PapanSkorBoard from './PapanSkorBoard.vue'
import { addPoint, newMatch, swapSides } from '../lib/scoreboard'

const wake = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), ensure: vi.fn() }))
vi.mock('../lib/wakeLock.js', () => ({ createWakeLock: () => wake }))

const scored = (a, b) => {
  let m = newMatch('Andi', 'Budi')
  for (let i = 0; i < a; i++) m = addPoint(m, 'a')
  for (let i = 0; i < b; i++) m = addPoint(m, 'b')
  return m
}
let wrappers = []
const board = (match) => {
  const w = mount(PapanSkorBoard, { props: { match }, attachTo: document.body, global: { stubs: { teleport: true } } })
  wrappers.push(w)
  return w
}
const t = (w, id) => w.find(`[data-test="${id}"]`)
const down = (w, id, init = {}) => t(w, id).trigger('pointerdown', { isPrimary: true, ...init })

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-07T10:00:00'))
  wake.start.mockClear()
  wake.stop.mockClear()
  wake.ensure.mockClear()
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.useRealTimers()
})

describe('PapanSkorBoard', () => {
  it('renders names and scores, and follows side swap', () => {
    const m = scored(3, 1)
    const w = board(m)
    expect(t(w, 'name-L').text()).toBe('Andi')
    expect(t(w, 'score-L').text()).toBe('3')
    expect(t(w, 'score-R').text()).toBe('1')
    const w2 = board(swapSides(m))
    expect(t(w2, 'name-L').text()).toBe('Budi')
  })

  it('adds a point to the tapped half', () => {
    const w = board(newMatch('Andi', 'Budi'))
    down(w, 'half-R')
    expect(w.emitted('change')[0][0].b.score).toBe(1)
  })

  it('ignores a second tap within the gap, accepts after', () => {
    const w = board(newMatch('Andi', 'Budi'))
    down(w, 'half-L')
    vi.advanceTimersByTime(300)
    down(w, 'half-R')
    expect(w.emitted('change')).toHaveLength(1)
    vi.advanceTimersByTime(300)
    down(w, 'half-R')
    expect(w.emitted('change')).toHaveLength(2)
  })

  it('a second pointer within 600 ms is ignored (other half, non-primary), after that a non-primary one counts', () => {
    const w = board(newMatch('Andi', 'Budi'))
    down(w, 'half-L')
    down(w, 'half-R', { isPrimary: false })
    expect(w.emitted('change')).toHaveLength(1)
    vi.advanceTimersByTime(600)
    down(w, 'half-R', { isPrimary: false })
    expect(w.emitted('change')).toHaveLength(2)
  })

  it('ignores non-main mouse buttons', () => {
    const w = board(newMatch('Andi', 'Budi'))
    const ev = new Event('pointerdown', { bubbles: true })
    Object.assign(ev, { button: 2, isPrimary: true })
    t(w, 'half-L').element.dispatchEvent(ev)
    expect(w.emitted('change')).toBeUndefined()
  })

  it('an accepted tap re-arms the wake lock, a rejected one does not', () => {
    const w = board(newMatch('Andi', 'Budi'))
    down(w, 'half-L')
    expect(wake.ensure).toHaveBeenCalledTimes(1)
    down(w, 'half-R')
    expect(wake.ensure).toHaveBeenCalledTimes(1)
  })

  it('does not score when the pointer lands on the minus button', () => {
    const w = board(scored(2, 0))
    down(w, 'minus-L')
    expect(w.emitted('change')).toBeUndefined()
  })

  it('minus is disabled at 0 and otherwise reduces with a toast', async () => {
    const w = board(newMatch('Andi', 'Budi'))
    expect(t(w, 'minus-L').attributes('disabled')).toBeDefined()
    const w2 = board(scored(2, 0))
    await t(w2, 'minus-L').trigger('click')
    expect(w2.emitted('change')[0][0].a.score).toBe(1)
    expect(t(w2, 'toast').text()).toBe('Andi dikurangin 1')
  })

  it('undo is disabled without history and cancels the last point', async () => {
    const w = board(newMatch('Andi', 'Budi'))
    expect(t(w, 'undo').attributes('disabled')).toBeDefined()
    const w2 = board(scored(2, 1))
    await t(w2, 'undo').trigger('click')
    expect(w2.emitted('change')[0][0].b.score).toBe(0)
    expect(t(w2, 'toast').text()).toBe('Poin Budi dibatalin')
  })

  it('swap toasts', async () => {
    const w = board(scored(1, 0))
    await t(w, 'swap').trigger('click')
    expect(w.emitted('change')[0][0].left).toBe('b')
    expect(t(w, 'toast').text()).toBe('Sisi ditukar')
  })

  it('reset at 0-0 only toasts', async () => {
    const w = board(newMatch('Andi', 'Budi'))
    await t(w, 'reset').trigger('click')
    expect(t(w, 'toast').text()).toBe('Masih 0–0')
    expect(t(w, 'ask').exists()).toBe(false)
  })

  it('reset asks first, can be cancelled or confirmed', async () => {
    const w = board(scored(12, 11))
    await t(w, 'reset').trigger('click')
    expect(t(w, 'ask').text()).toContain('Skor 12–11 bakal ilang.')
    await t(w, 'ask-no').trigger('click')
    expect(t(w, 'ask').exists()).toBe(false)
    expect(w.emitted('change')).toBeUndefined()
    await t(w, 'reset').trigger('click')
    await t(w, 'ask-yes').trigger('click')
    const m = w.emitted('change')[0][0]
    expect([m.a.score, m.b.score]).toEqual([0, 0])
    expect(t(w, 'toast').text()).toBe('Balik ke 0–0')
    expect(t(w, 'ask').exists()).toBe(false)
  })

  it('toast disappears after 1600 ms', async () => {
    const w = board(scored(1, 0))
    await t(w, 'swap').trigger('click')
    vi.advanceTimersByTime(1599)
    await w.vm.$nextTick()
    expect(t(w, 'toast').classes()).toContain('ps-on')
    vi.advanceTimersByTime(1)
    await w.vm.$nextTick()
    expect(t(w, 'toast').classes()).not.toContain('ps-on')
  })

  it('exit emits exit', async () => {
    const w = board(newMatch('Andi', 'Budi'))
    await t(w, 'exit').trigger('click')
    expect(w.emitted('exit')).toHaveLength(1)
  })

  it('keeps the screen awake while mounted', () => {
    const w = board(newMatch('Andi', 'Budi'))
    expect(wake.start).toHaveBeenCalledTimes(1)
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    expect(wake.stop).toHaveBeenCalledTimes(1)
  })
})
