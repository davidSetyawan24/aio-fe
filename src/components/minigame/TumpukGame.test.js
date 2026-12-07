import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TumpukGame from './TumpukGame.vue'
import { STORAGE_KEY } from '@/lib/miniGame.js'

const fillRect = vi.fn()
const ctxStub = new Proxy({ fillRect }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true } })
let rafCbs = []
let wrappers = []
let saveSpy

const mountGame = () => {
  const w = mount(TumpukGame, { attachTo: document.body, global: { stubs: { teleport: true } } })
  wrappers.push(w)
  return w
}
const frame = (ms = 16) => {
  const cbs = rafCbs
  rafCbs = []
  cbs.forEach((cb) => cb(performance.now() + ms))
}
const tp = (w, id) => w.find(`[data-test="${id}"]`)
const key = (code, target = window) => {
  const e = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true })
  target.dispatchEvent(e)
  return e
}
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  rafCbs = []
  vi.useFakeTimers()
  vi.stubGlobal('requestAnimationFrame', (cb) => { rafCbs.push(cb); return rafCbs.length })
  vi.stubGlobal('cancelAnimationFrame', () => { rafCbs = [] })
  HTMLCanvasElement.prototype.getContext = () => ctxStub
  HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ width: 300, height: 500, left: 0, top: 0, right: 300, bottom: 500 })
  fillRect.mockClear()
  saveSpy = vi.spyOn(Storage.prototype, 'setItem')
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('TumpukGame', () => {
  it('shows Tinggi and Rekor stats', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, best: { tumpuk: 7, tangkep: 0, cocokin: 0, gabung: 0 }, pecahinTotal: 0, gabung: null }))
    const w = mountGame()
    expect(tp(w, 'mg-stat-0').text()).toContain('Tinggi')
    expect(tp(w, 'mg-stat-0').text()).toContain('0')
    expect(tp(w, 'mg-stat-1').text()).toContain('Rekor')
    expect(tp(w, 'mg-stat-1').text()).toContain('7')
  })

  it('hint disappears after first tap and a tap raises the score', async () => {
    const w = mountGame()
    expect(tp(w, 'tp-hint').exists()).toBe(true)
    // balok awal di kanan; pas menutupi balok dasar sebagian → pasti ada overlap
    await tp(w, 'tp-canvas').trigger('pointerdown')
    expect(tp(w, 'tp-hint').exists()).toBe(false)
    expect(tp(w, 'mg-stat-0').text()).toContain('1')
  })

  it('Space and Enter drop a block, key repeat is ignored', async () => {
    const w = mountGame()
    const e = key('Space')
    await w.vm.$nextTick()
    expect(e.defaultPrevented).toBe(true)
    expect(tp(w, 'mg-stat-0').text()).toContain('1')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', repeat: true, cancelable: true }))
    await w.vm.$nextTick()
    expect(tp(w, 'mg-stat-0').text()).toContain('1')
  })

  it('Enter also drops a block', async () => {
    const w = mountGame()
    key('Enter')
    await w.vm.$nextTick()
    expect(tp(w, 'mg-stat-0').text()).toContain('1')
  })

  it('ignores Space when a button inside the stage is focused', async () => {
    const w = mountGame()
    const btn = tp(w, 'mg-exit').element
    const e = key('Space', btn)
    await w.vm.$nextTick()
    expect(e.defaultPrevented).toBe(false)
    expect(tp(w, 'mg-stat-0').text()).toContain('0')
    expect(tp(w, 'tp-hint').exists()).toBe(true)
  })

  it('miss shows result after 900 ms and saves the record once', async () => {
    const w = mountGame()
    // jatuhin sekali (skor 1), geser balok ke ujung berlawanan, jatuhin lagi → meleset
    key('Space')
    await w.vm.$nextTick()
    let guard = 0
    while (!tp(w, 'mg-result').exists() && guard++ < 60) {
      for (let k = 0; k < 4; k++) frame(50)
      key('Space')
      vi.advanceTimersByTime(950)
      await w.vm.$nextTick()
    }
    expect(tp(w, 'mg-result').exists()).toBe(true)
    expect(tp(w, 'mg-result').text()).toContain('Menaranya roboh!')
    expect(tp(w, 'mg-result').text()).toContain('tingkat')
    expect(tp(w, 'mg-result').text()).toContain('💥')
    const writes = saveSpy.mock.calls.filter((c) => c[0] === STORAGE_KEY)
    expect(writes.length).toBe(1)
    expect(stored().best.tumpuk).toBeGreaterThanOrEqual(1)
  })

  it('taps and keys are ignored during the 900 ms before the result card', async () => {
    const w = mountGame()
    let guard = 0
    let crashed = false
    // paksa miss: pindahin balok jauh dari tumpukan lewat frame, jatuhin sampai skor berhenti nambah
    while (guard++ < 80) {
      for (let k = 0; k < 4; k++) frame(50)
      const before = tp(w, 'mg-stat-0').text()
      key('Space')
      await w.vm.$nextTick()
      if (tp(w, 'mg-stat-0').text() === before) { crashed = true; break }
    }
    expect(crashed).toBe(true)
    const score = tp(w, 'mg-stat-0').text()
    key('Space')
    await tp(w, 'tp-canvas').trigger('pointerdown')
    expect(tp(w, 'mg-stat-0').text()).toBe(score)
    expect(tp(w, 'mg-result').exists()).toBe(false)
  })

  it('background right after the collapse does not pause: no pause layer, card still shows', async () => {
    const w = mountGame()
    let guard = 0
    let crashed = false
    while (guard++ < 80) {
      for (let k = 0; k < 4; k++) frame(50)
      const before = tp(w, 'mg-stat-0').text()
      key('Space')
      await w.vm.$nextTick()
      if (tp(w, 'mg-stat-0').text() === before) { crashed = true; break }
    }
    expect(crashed).toBe(true)
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
    await w.vm.$nextTick()
    expect(tp(w, 'mg-pause').exists()).toBe(false)
    vi.advanceTimersByTime(950)
    await w.vm.$nextTick()
    expect(tp(w, 'mg-result').exists()).toBe(true)
    expect(tp(w, 'mg-pause').exists()).toBe(false)
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  })

  it('unmount before 900 ms leaves no result; the record is already saved once', async () => {
    const w = mountGame()
    let guard = 0
    let crashed = false
    while (guard++ < 80) {
      for (let k = 0; k < 4; k++) frame(50)
      const before = tp(w, 'mg-stat-0').text()
      key('Space')
      await w.vm.$nextTick()
      if (tp(w, 'mg-stat-0').text() === before) { crashed = true; break }
    }
    expect(crashed).toBe(true)
    w.unmount()
    wrappers = []
    vi.advanceTimersByTime(2000)
    expect(document.querySelector('[data-test="mg-result"]')).toBeNull()
    expect(saveSpy.mock.calls.filter((c) => c[0] === STORAGE_KEY).length).toBe(1)
    expect(stored().best.tumpuk).toBeGreaterThanOrEqual(1)
    expect(rafCbs.length).toBe(0)
  })

  it('background pauses and resume does not drop a block; Space while paused only resumes', async () => {
    const w = mountGame()
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
    await w.vm.$nextTick()
    expect(tp(w, 'mg-pause').exists()).toBe(true)
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    document.dispatchEvent(new Event('visibilitychange'))
    await tp(w, 'mg-pause').trigger('pointerdown')
    expect(tp(w, 'mg-stat-0').text()).toContain('0')
    await tp(w, 'mg-pause').trigger('click')
    expect(tp(w, 'mg-pause').exists()).toBe(false)
    expect(tp(w, 'mg-stat-0').text()).toContain('0')
    // jeda lagi lalu Spasi
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
    await w.vm.$nextTick()
    key('Space')
    await w.vm.$nextTick()
    expect(tp(w, 'mg-pause').exists()).toBe(false)
    expect(tp(w, 'mg-stat-0').text()).toContain('0')
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  })

  it('does not redraw while paused, redraws once on resize', async () => {
    let roCb = null
    vi.stubGlobal('ResizeObserver', class { constructor(cb) { roCb = cb } observe() {} disconnect() {} })
    const w = mountGame()
    frame(16)
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
    await w.vm.$nextTick()
    frame(16)
    frame(16)
    fillRect.mockClear()
    for (let k = 0; k < 5; k++) frame(16)
    expect(fillRect).not.toHaveBeenCalled()
    HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ width: 400, height: 500, left: 0, top: 0, right: 400, bottom: 500 })
    roCb()
    frame(16)
    expect(fillRect).toHaveBeenCalledTimes(1)
    frame(16)
    expect(fillRect).toHaveBeenCalledTimes(1)
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  })

  it('exit from stage is forwarded', async () => {
    const w = mountGame()
    await tp(w, 'mg-exit').trigger('click')
    expect(w.emitted('exit')).toBeTruthy()
  })
})
