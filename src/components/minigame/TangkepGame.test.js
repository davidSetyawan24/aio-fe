import { DOMWrapper, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TangkepGame from './TangkepGame.vue'
import { STORAGE_KEY } from '@/lib/miniGame.js'

const fillRect = vi.fn()
const arc = vi.fn()
const ctxStub = new Proxy({ fillRect, arc }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true } })
let rafCbs = []
let wrappers = []
let saveSpy
let clock = 1000
let rects

const mountGame = () => {
  // Teleport asli ke <ion-app> (stub-nya bikin ulang isi slot tiap Stage render ulang)
  if (!document.querySelector('ion-app')) document.body.appendChild(document.createElement('ion-app'))
  const w = mount(TangkepGame, { attachTo: document.body })
  wrappers.push(w)
  return w
}
// maju satu frame; ms = selisih waktu rAF
const frame = (ms = 16) => {
  const cbs = rafCbs
  rafCbs = []
  clock += ms
  cbs.forEach((cb) => cb(clock))
}
// maju `sec` detik lewat frame 100 ms
const advance = async (w, sec) => {
  for (let k = 0; k < Math.round(sec * 10); k++) frame(100)
  await w.vm.$nextTick()
}
const tp = (w, id) => new DOMWrapper(document.body).find(`[data-test="${id}"]`)
const tap = async (w, x, y) => {
  tp(w, 'tk-canvas').element.dispatchEvent(new MouseEvent('pointerdown', { clientX: x, clientY: y, bubbles: true, cancelable: true }))
  await w.vm.$nextTick()
}
const CENTER = [150, 261] // Math.random = 0.5 di arena 300x500, R = 28
const scale = (w) => parseFloat(tp(w, 'tk-bar-fill').element.style.transform.replace('scaleX(', ''))
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
const setHidden = (v) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => v })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  rafCbs = []
  clock = 1000
  rects = { width: 300, height: 500, left: 0, top: 0, right: 300, bottom: 500 }
  vi.useFakeTimers()
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  vi.stubGlobal('requestAnimationFrame', (cb) => { rafCbs.push(cb); return rafCbs.length })
  vi.stubGlobal('cancelAnimationFrame', () => { rafCbs = [] })
  HTMLCanvasElement.prototype.getContext = () => ctxStub
  HTMLCanvasElement.prototype.getBoundingClientRect = () => rects
  fillRect.mockClear()
  arc.mockClear()
  saveSpy = vi.spyOn(Storage.prototype, 'setItem')
})
afterEach(() => {
  setHidden(false)
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.querySelector('ion-app')?.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('TangkepGame', () => {
  it('shows Skor and Rekor stats and the start hint', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, best: { tumpuk: 0, tangkep: 9, cocokin: 0, gabung: 0 }, pecahinTotal: 0, gabung: null }))
    const w = mountGame()
    expect(tp(w, 'mg-stat-0').text()).toContain('Skor')
    expect(tp(w, 'mg-stat-1').text()).toContain('Rekor')
    expect(tp(w, 'mg-stat-1').text()).toContain('9')
    expect(tp(w, 'tk-hint').text()).toBe('Tap buat mulai · 60 detik')
    expect(tp(w, 'tk-bar-fill').attributes('style')).toContain('scaleX(1)')
  })

  it('first tap only starts the game (no miss, no score)', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    expect(tp(w, 'tk-hint').exists()).toBe(false)
    expect(tp(w, 'mg-stat-0').text()).toContain('0')
    expect(tp(w, 'mg-stat-0').classes()).not.toContain('mg-hot')
  })

  it('tapping a target scores a point', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    frame(16) // bulatan pertama muncul di tengah
    await tap(w, ...CENTER)
    expect(tp(w, 'mg-stat-0').text()).toContain('1')
  })

  it('combo of 6 turns the first stat hot, an empty tap resets it', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    for (let k = 0; k < 6; k++) {
      await advance(w, 1)
      await tap(w, ...CENTER)
    }
    expect(tp(w, 'mg-stat-0').classes()).toContain('mg-hot')
    // 5 poin biasa (1 tiap) + yang ke-6 bernilai 2
    expect(tp(w, 'mg-stat-0').text()).toContain('7')
    await tap(w, 5, 495) // kosong
    await w.vm.$nextTick()
    expect(tp(w, 'mg-stat-0').classes()).not.toContain('mg-hot')
    expect(tp(w, 'mg-stat-0').text()).toContain('7')
  })

  it('a target that expires breaks the combo', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    for (let k = 0; k < 6; k++) {
      await advance(w, 1)
      await tap(w, ...CENTER)
    }
    expect(tp(w, 'mg-stat-0').classes()).toContain('mg-hot')
    await advance(w, 5) // bulatan muncul lalu hilang sendiri
    expect(tp(w, 'mg-stat-0').classes()).not.toContain('mg-hot')
  })

  it('after 60 seconds shows the result after 400 ms and saves the record once', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    frame(16)
    await tap(w, ...CENTER)
    await advance(w, 61)
    expect(tp(w, 'mg-result').exists()).toBe(false)
    vi.advanceTimersByTime(400)
    await w.vm.$nextTick()
    const r = tp(w, 'mg-result')
    expect(r.exists()).toBe(true)
    expect(r.text()).toContain('⏱️')
    expect(r.text()).toContain('Waktunya abis!')
    expect(r.text()).toContain('poin')
    expect(tp(w, 'mg-record').text()).toContain('Rekor baru')
    expect(saveSpy.mock.calls.filter((c) => c[0] === STORAGE_KEY).length).toBe(1)
    expect(stored().best.tangkep).toBe(1)
    expect(tp(w, 'mg-stat-1').text()).toContain('1')
  })

  it('saves the record the moment time is up, before the card shows', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    frame(16)
    await tap(w, ...CENTER)
    await advance(w, 61)
    expect(tp(w, 'mg-result').exists()).toBe(false)
    expect(stored().best.tangkep).toBe(1)
    vi.advanceTimersByTime(400)
    await w.vm.$nextTick()
    expect(tp(w, 'mg-record').text()).toContain('Rekor baru')
    expect(saveSpy.mock.calls.filter((c) => c[0] === STORAGE_KEY).length).toBe(1)
  })

  it('no record chip when score is 0; keeps old record text', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, best: { tumpuk: 0, tangkep: 4, cocokin: 0, gabung: 0 }, pecahinTotal: 0, gabung: null }))
    const w = mountGame()
    await tap(w, ...CENTER)
    await advance(w, 61)
    vi.advanceTimersByTime(400)
    await w.vm.$nextTick()
    expect(tp(w, 'mg-result').exists()).toBe(true)
    expect(tp(w, 'mg-record').text()).toBe('Rekor 4')
    expect(stored().best.tangkep).toBe(4)
  })

  it('taps after time is up do nothing; Main lagi restarts from the hint', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    await advance(w, 61)
    await tap(w, ...CENTER)
    expect(tp(w, 'mg-stat-0').text()).toContain('0')
    vi.advanceTimersByTime(400)
    await w.vm.$nextTick()
    vi.advanceTimersByTime(400)
    await w.vm.$nextTick()
    await tp(w, 'mg-again').trigger('click')
    expect(tp(w, 'mg-result').exists()).toBe(false)
    expect(tp(w, 'tk-hint').exists()).toBe(true)
    expect(tp(w, 'tk-bar-fill').attributes('style')).toContain('scaleX(1)')
    await tap(w, ...CENTER)
    expect(tp(w, 'tk-hint').exists()).toBe(false)
  })

  it('bar shrinks smoothly every frame (not in coarse steps)', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    frame(100)
    expect(scale(w)).toBeCloseTo(59.9 / 60, 5)
    frame(100)
    expect(scale(w)).toBeCloseTo(59.8 / 60, 5)
  })

  it('bar turns red under 10 seconds left', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    await advance(w, 49)
    expect(tp(w, 'tk-bar').classes()).not.toContain('mg-low')
    await advance(w, 2)
    expect(tp(w, 'tk-bar').classes()).toContain('mg-low')
  })

  it('background pauses only after start, and time does not run while paused', async () => {
    const w = mountGame()
    setHidden(true)
    await w.vm.$nextTick()
    expect(tp(w, 'mg-pause').exists()).toBe(false) // belum mulai
    setHidden(false)
    await tap(w, ...CENTER)
    await advance(w, 10)
    const bar = tp(w, 'tk-bar-fill').attributes('style')
    setHidden(true)
    await w.vm.$nextTick()
    expect(tp(w, 'mg-pause').exists()).toBe(true)
    await advance(w, 200)
    expect(tp(w, 'tk-bar-fill').attributes('style')).toBe(bar)
    expect(tp(w, 'mg-result').exists()).toBe(false)
    setHidden(false)
    await tp(w, 'mg-pause').trigger('pointerdown')
    await tp(w, 'mg-pause').trigger('click')
    expect(tp(w, 'mg-pause').exists()).toBe(false)
    expect(tp(w, 'mg-stat-0').text()).toContain('0') // tap di lapisan jeda bukan tap kosong / skor
  })

  it('no pause layer while the result card is up or time is up', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    await advance(w, 61)
    setHidden(true)
    await w.vm.$nextTick()
    expect(tp(w, 'mg-pause').exists()).toBe(false)
    vi.advanceTimersByTime(400)
    await w.vm.$nextTick()
    expect(tp(w, 'mg-pause').exists()).toBe(false)
  })

  it('has no keyboard controls (Space / Enter do nothing)', async () => {
    const w = mountGame()
    for (const code of ['Space', 'Enter']) window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
    await w.vm.$nextTick()
    expect(tp(w, 'tk-hint').exists()).toBe(true)
  })

  it('unmount before the result card leaves no result, saves the record once, no frames', async () => {
    const w = mountGame()
    await tap(w, ...CENTER)
    frame(16)
    await tap(w, ...CENTER)
    await advance(w, 61)
    w.unmount()
    wrappers = []
    vi.advanceTimersByTime(2000)
    expect(document.querySelector('[data-test="mg-result"]')).toBeNull()
    expect(saveSpy.mock.calls.filter((c) => c[0] === STORAGE_KEY).length).toBe(1)
    expect(stored().best.tangkep).toBe(1)
    expect(rafCbs.length).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('redraws only when something changes (not while paused, once on resize)', async () => {
    let roCb = null
    vi.stubGlobal('ResizeObserver', class { constructor(cb) { roCb = cb } observe() {} disconnect() {} })
    const w = mountGame()
    await tap(w, ...CENTER)
    frame(16)
    setHidden(true)
    await w.vm.$nextTick()
    frame(16)
    frame(16)
    fillRect.mockClear()
    arc.mockClear()
    for (let k = 0; k < 5; k++) frame(16)
    expect(arc).not.toHaveBeenCalled()
    rects = { width: 400, height: 500, left: 0, top: 0, right: 400, bottom: 500 }
    roCb()
    frame(16)
    const once = arc.mock.calls.length
    expect(once).toBeGreaterThan(0)
    frame(16)
    expect(arc.mock.calls.length).toBe(once)
  })

  it('resize mid-game keeps targets inside and the game playable', async () => {
    let roCb = null
    vi.stubGlobal('ResizeObserver', class { constructor(cb) { roCb = cb } observe() {} disconnect() {} })
    Math.random.mockReturnValue(0.999) // bulatan muncul dekat pojok kanan bawah: (±264, ±464)
    const w = mountGame()
    await tap(w, ...CENTER) // tap pertama cuma mulai
    frame(16)
    rects = { width: 200, height: 300, left: 0, top: 0, right: 200, bottom: 300 }
    roCb()
    frame(16)
    // arena jadi 200x300: bulatan WAJIB pindah ke x<=200-36=164, y<=300-36=264
    await tap(w, 164, 264)
    expect(tp(w, 'mg-stat-0').text()).toContain('1')
  })

  it('exit from stage is forwarded', async () => {
    const w = mountGame()
    await tp(w, 'mg-exit').trigger('click')
    expect(w.emitted('exit')).toBeTruthy()
  })
})
