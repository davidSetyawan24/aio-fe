import { readFileSync } from 'node:fs'
import { DOMWrapper, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PecahinGame from './PecahinGame.vue'
import { STORAGE_KEY } from '@/lib/miniGame.js'

let wrappers = []
let roCb
let roDisconnect
let size

const mountGame = async () => {
  if (!document.querySelector('ion-app')) document.body.appendChild(document.createElement('ion-app'))
  const w = mount(PecahinGame, { attachTo: document.body })
  wrappers.push(w)
  await w.vm.$nextTick()
  await w.vm.$nextTick()
  return w
}
const tp = (id) => new DOMWrapper(document.body).find(`[data-test="${id}"]`)
const bub = (i) => tp(`pc-bub-${i}`)
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
const bubCount = () => document.querySelectorAll('.mg-pc-bub').length
const poppedCount = () => document.querySelectorAll('.mg-pc-pop').length
// koordinat X = indeks gelembung (elementFromPoint dipalsuin)
const ptr = (type, x, extra = {}) => {
  const e = new MouseEvent(type, { clientX: x, clientY: 0, bubbles: true, cancelable: true })
  Object.defineProperty(e, 'pointerId', { value: extra.id ?? 1 })
  Object.defineProperty(e, 'pointerType', { value: extra.kind ?? 'touch' })
  Object.defineProperty(e, 'buttons', { value: extra.buttons ?? (type === 'pointerdown' || type === 'pointermove' ? 1 : 0) })
  Object.defineProperty(e, 'button', { value: extra.button ?? 0 })
  return e
}
const fire = async (w, type, x, extra) => {
  const target = type === 'pointerup' || type === 'pointercancel' ? window : tp('pc-root').element
  target.dispatchEvent(ptr(type, x, extra))
  await w.vm.$nextTick()
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.useFakeTimers()
  size = { width: 390, height: 700 }
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb) { roCb = cb }
    observe() {}
    disconnect() { roDisconnect?.() }
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ ...size, top: 0, left: 0, right: size.width, bottom: size.height }))
  document.elementFromPoint = vi.fn((x) => document.querySelector(`[data-i="${x}"]`))
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.querySelector('ion-app')?.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  delete document.elementFromPoint
  delete navigator.vibrate
  roDisconnect = undefined
})

describe('PecahinGame', () => {
  it('shows Pecah 0 and Total from storage, builds grid', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, best: {}, pecahinTotal: 1234, gabung: null }))
    await mountGame()
    expect(tp('mg-stat-0').text()).toContain('Pecah')
    expect(tp('mg-stat-0').text()).toContain('0')
    expect(tp('mg-stat-1').text()).toContain('Total')
    expect(tp('mg-stat-1').text()).toContain('1.234')
    expect(bubCount()).toBeGreaterThanOrEqual(15)
    expect(tp('pc-root').attributes('aria-label')).toMatch(/Gelembung/)
  })

  it('initial grow delay is (col+row)*25 ms', async () => {
    await mountGame()
    expect(bub(0).element.style.animationDelay).toBe('0ms')
    expect(bub(6).element.style.animationDelay).toBe('50ms') // kolom 1, baris 1 (5 kolom)
  })

  it('pointerdown pops, counts, saves and vibrates', async () => {
    const w = await mountGame()
    const vib = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vib })
    await fire(w, 'pointerdown', 3)
    expect(bub(3).classes()).toContain('mg-pc-pop')
    expect(tp('mg-stat-0').text()).toContain('1')
    expect(tp('mg-stat-1').text()).toContain('1')
    expect(stored().pecahinTotal).toBe(1)
    expect(vib).toHaveBeenCalledWith(6)
  })

  it('same bubble is not counted twice', async () => {
    const w = await mountGame()
    await fire(w, 'pointerdown', 3)
    await fire(w, 'pointermove', 3)
    await fire(w, 'pointerdown', 3, { id: 2 })
    expect(stored().pecahinTotal).toBe(1)
    expect(poppedCount()).toBe(1)
  })

  it('touch move pops while finger is down', async () => {
    const w = await mountGame()
    await fire(w, 'pointerdown', 0)
    await fire(w, 'pointermove', 1)
    await fire(w, 'pointermove', 2)
    expect(poppedCount()).toBe(3)
  })

  it('mouse move without holding does not pop; holding does; release stops', async () => {
    const w = await mountGame()
    await fire(w, 'pointermove', 4, { kind: 'mouse' })
    expect(poppedCount()).toBe(0)
    await fire(w, 'pointerdown', 0, { kind: 'mouse' })
    await fire(w, 'pointermove', 1, { kind: 'mouse' })
    expect(poppedCount()).toBe(2)
    await fire(w, 'pointerup', 0, { kind: 'mouse' })
    await fire(w, 'pointermove', 2, { kind: 'mouse' })
    expect(poppedCount()).toBe(2)
  })

  it('ignores points that are not bubbles', async () => {
    const w = await mountGame()
    document.elementFromPoint = vi.fn(() => document.body)
    await fire(w, 'pointerdown', 0)
    expect(poppedCount()).toBe(0)
  })

  it('popping everything regrows all after 450 ms, no result card', async () => {
    const w = await mountGame()
    const n = bubCount()
    await fire(w, 'pointerdown', 0)
    for (let i = 1; i < n; i++) await fire(w, 'pointermove', i)
    expect(poppedCount()).toBe(n)
    vi.advanceTimersByTime(449)
    await w.vm.$nextTick()
    expect(poppedCount()).toBe(n)
    vi.advanceTimersByTime(1)
    await w.vm.$nextTick()
    expect(poppedCount()).toBe(0)
    // ombak dari gelembung terakhir
    expect(bub(n - 1).element.style.animationDelay).toBe('0ms')
    expect(bub(n - 2).element.style.animationDelay).toBe('45ms')
    expect(tp('mg-result').exists()).toBe(false)
    expect(tp('mg-stat-0').text()).toContain(String(n))
  })

  it('rebuilds only when cols/rows/size change, keeping totals', async () => {
    const w = await mountGame()
    await fire(w, 'pointerdown', 2)
    size = { width: 390, height: 700 }
    roCb()
    await w.vm.$nextTick()
    expect(poppedCount()).toBe(1)
    size = { width: 800, height: 600 }
    roCb()
    await w.vm.$nextTick()
    expect(poppedCount()).toBe(0)
    expect(tp('mg-stat-0').text()).toContain('1')
    expect(stored().pecahinTotal).toBe(1)
  })

  it('rebuild cancels a pending regrow timer', async () => {
    const w = await mountGame()
    const n = bubCount()
    await fire(w, 'pointerdown', 0)
    for (let i = 1; i < n; i++) await fire(w, 'pointermove', i)
    size = { width: 1000, height: 700 }
    roCb()
    await w.vm.$nextTick()
    const before = bubCount()
    vi.advanceTimersByTime(500)
    await w.vm.$nextTick()
    expect(bubCount()).toBe(before)
    expect(poppedCount()).toBe(0)
  })

  it('unmount cleans listeners, observer and timers', async () => {
    const w = await mountGame()
    roDisconnect = vi.fn()
    const rm = vi.spyOn(window, 'removeEventListener')
    const n = bubCount()
    await fire(w, 'pointerdown', 0)
    for (let i = 1; i < n; i++) await fire(w, 'pointermove', i)
    w.unmount()
    wrappers = []
    expect(roDisconnect).toHaveBeenCalled()
    expect(rm.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(['pointerup', 'pointercancel']))
    expect(vi.getTimerCount()).toBe(0)
  })

  it('dark-mode opacity rule never applies to popped bubbles (source check; jsdom cannot compute scoped styles)', () => {
    const src = readFileSync('src/components/minigame/PecahinGame.vue', 'utf8')
    expect(src).toContain(':root.theme-dark .mg-pc-bub:not(.mg-pc-pop) { opacity: .92; }')
    expect(src).not.toMatch(/:root\.theme-dark \.mg-pc-bub \{/)
    expect(src).toMatch(/\.mg-pc-bub\.mg-pc-pop \{[^}]*opacity: 0/)
  })

  it('mouse move with buttons 0 does not pop even after a stuck down', async () => {
    const w = await mountGame()
    await fire(w, 'pointerdown', 0, { kind: 'mouse' })
    await fire(w, 'pointermove', 1, { kind: 'mouse', buttons: 0 })
    expect(poppedCount()).toBe(1)
  })

  it('right click does not pop and is not held', async () => {
    const w = await mountGame()
    await fire(w, 'pointerdown', 0, { kind: 'mouse', button: 2, buttons: 2 })
    expect(poppedCount()).toBe(0)
    await fire(w, 'pointermove', 1, { kind: 'mouse' })
    expect(poppedCount()).toBe(0)
  })

  it('pen hover does not pop, held pen does', async () => {
    const w = await mountGame()
    await fire(w, 'pointermove', 3, { kind: 'pen', buttons: 0 })
    expect(poppedCount()).toBe(0)
    await fire(w, 'pointerdown', 0, { kind: 'pen' })
    await fire(w, 'pointermove', 1, { kind: 'pen' })
    expect(poppedCount()).toBe(2)
  })

  it('captures the pointer on the root; survives missing/throwing capture', async () => {
    const w = await mountGame()
    const el = tp('pc-root').element
    el.setPointerCapture = vi.fn()
    await fire(w, 'pointerdown', 0, { id: 7 })
    expect(el.setPointerCapture).toHaveBeenCalledWith(7)
    el.setPointerCapture = vi.fn(() => { throw new Error('x') })
    await fire(w, 'pointerdown', 1, { id: 8 })
    expect(poppedCount()).toBe(2)
    delete el.setPointerCapture
    await fire(w, 'pointerdown', 2, { id: 9 })
    expect(poppedCount()).toBe(3)
  })

  it('rebuild before any regrow recreates bubble elements', async () => {
    const w = await mountGame()
    const before = bub(0).element
    size = { width: 800, height: 600 }
    roCb()
    await w.vm.$nextTick()
    expect(bub(0).element).not.toBe(before)
  })

  it('regrow recreates bubble elements', async () => {
    const w = await mountGame()
    const n = bubCount()
    const before = bub(0).element
    for (let i = 0; i < n; i++) await fire(w, 'pointermove', i)
    vi.advanceTimersByTime(450)
    await w.vm.$nextTick()
    expect(bub(0).element).not.toBe(before)
  })
})
