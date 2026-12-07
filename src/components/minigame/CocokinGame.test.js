import { DOMWrapper, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CocokinGame from './CocokinGame.vue'
import MiniGameStage from './MiniGameStage.vue'
import { STORAGE_KEY } from '@/lib/miniGame.js'

let wrappers = []
let saveSpy

const mountGame = () => {
  // Teleport asli ke <ion-app> (stub-nya bikin ulang isi slot tiap Stage render ulang)
  if (!document.querySelector('ion-app')) document.body.appendChild(document.createElement('ion-app'))
  const w = mount(CocokinGame, { attachTo: document.body })
  wrappers.push(w)
  return w
}
const tp = (id) => new DOMWrapper(document.body).find(`[data-test="${id}"]`)
const card = (i) => tp(`cc-card-${i}`)
const emoji = (i) => card(i).find('.mg-cc-f').text()
const pairOf = (i) => { for (let j = 0; j < 16; j++) if (j !== i && emoji(j) === emoji(i)) return j; return -1 }
const wrongOf = (i) => { for (let j = 0; j < 16; j++) if (emoji(j) !== emoji(i)) return j; return -1 }
const click = async (w, i) => { await card(i).trigger('click'); await w.vm.$nextTick() }
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
const saves = () => saveSpy.mock.calls.filter((c) => c[0] === STORAGE_KEY).length
const setHidden = (v) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => v })
  document.dispatchEvent(new Event('visibilitychange'))
}
// buka pasangan i lalu tunggu 200 ms
const match = async (w, i) => {
  await click(w, i)
  await click(w, pairOf(i))
  vi.advanceTimersByTime(200)
  await w.vm.$nextTick()
}
// beresin semua pasangan (yang udah done dilewati)
const solveAll = async (w) => {
  const seen = new Set()
  for (let i = 0; i < 16; i++) {
    if (seen.has(i)) continue
    seen.add(i); seen.add(pairOf(i))
    await match(w, i)
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  saveSpy = vi.spyOn(Storage.prototype, 'setItem')
})
afterEach(() => {
  setHidden(false)
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.querySelector('ion-app')?.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
  delete navigator.vibrate
})

describe('CocokinGame', () => {
  it('shows Langkah 0 and Waktu 0 dtk, 16 closed cards', () => {
    mountGame()
    expect(tp('mg-stat-0').text()).toContain('Langkah')
    expect(tp('mg-stat-0').text()).toContain('0')
    expect(tp('mg-stat-1').text()).toContain('Waktu')
    expect(tp('mg-stat-1').text()).toContain('0 dtk')
    expect(card(0).attributes('aria-label')).toBe('Kartu ketutup')
    expect(tp('cc-grid').findAll('button')).toHaveLength(16)
    expect(card(0).find('.mg-cc-b').text()).toBe('aio.')
  })

  it('matching pair becomes done after 200 ms and counts one move', async () => {
    const w = mountGame()
    const vib = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vib })
    await click(w, 0)
    expect(card(0).classes()).toContain('open')
    expect(card(0).attributes('aria-label')).toBe(emoji(0))
    await click(w, pairOf(0))
    expect(tp('mg-stat-0').text()).toContain('1')
    expect(card(0).classes()).not.toContain('done')
    // masih kebuka & nggak bisa di-tap selama 200 ms
    expect(card(0).classes()).toContain('open')
    expect(card(pairOf(0)).classes()).toContain('open')
    await click(w, 0)
    await click(w, pairOf(0))
    expect(tp('mg-stat-0').text()).toContain('1')
    // kartu ketiga di jendela itu kebuka sebagai kartu pertama baru
    const third = wrongOf(0)
    await click(w, third)
    expect(card(third).classes()).toContain('open')
    expect(tp('mg-stat-0').text()).toContain('1')
    vi.advanceTimersByTime(200)
    await w.vm.$nextTick()
    expect(card(0).classes()).toContain('done')
    expect(card(pairOf(0)).classes()).toContain('done')
    expect(card(0).classes()).toContain('open')
    expect(vib).toHaveBeenCalledWith(12)
    await click(w, 0) // kartu done diabaikan
    expect(tp('mg-stat-0').text()).toContain('1')
    // kartu ketiga tadi masih kebuka sebagai kartu pertama; pasangannya sekarang jadi langkah ke-2
    await click(w, pairOf(third))
    expect(tp('mg-stat-0').text()).toContain('2')
  })

  it('mismatch shakes at 380 ms, closes at 850 ms; third tap ignored meanwhile', async () => {
    const w = mountGame()
    const vib = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vib })
    const b = wrongOf(0)
    await click(w, 0)
    await click(w, b)
    expect(tp('mg-stat-0').text()).toContain('1')
    vi.advanceTimersByTime(380)
    await w.vm.$nextTick()
    expect(card(0).classes()).toContain('nope')
    const c = [...Array(16).keys()].find((k) => k !== 0 && k !== b)
    await click(w, c)
    expect(card(c).classes()).not.toContain('open')
    vi.advanceTimersByTime(470)
    await w.vm.$nextTick()
    expect(card(0).classes()).not.toContain('open')
    expect(card(0).classes()).not.toContain('nope')
    expect(card(b).classes()).not.toContain('open')
    expect(vib).not.toHaveBeenCalled()
    await click(w, c)
    expect(card(c).classes()).toContain('open')
  })

  it('time starts at the first card and shows floored seconds', async () => {
    const w = mountGame()
    vi.advanceTimersByTime(5000)
    await w.vm.$nextTick()
    expect(tp('mg-stat-1').text()).toContain('0 dtk')
    await click(w, 0)
    vi.advanceTimersByTime(3300)
    await w.vm.$nextTick()
    expect(tp('mg-stat-1').text()).toContain('3 dtk')
  })

  it('finishing: record saved at the last pair, card after 700 ms, saved once', async () => {
    const w = mountGame()
    await click(w, 0)
    vi.advanceTimersByTime(10800)
    await click(w, pairOf(0))
    vi.advanceTimersByTime(200)
    await solveAll(w)
    expect(tp('mg-result').exists()).toBe(false)
    expect(stored().best.cocokin).toBe(12)
    vi.advanceTimersByTime(700)
    await w.vm.$nextTick()
    const r = tp('mg-result')
    expect(r.exists()).toBe(true)
    expect(r.text()).toContain('🎉')
    expect(r.text()).toContain('Beres semua!')
    expect(r.text()).toContain('12 dtk')
    expect(r.text()).toContain('8 langkah')
    expect(tp('mg-record').text()).toContain('Rekor baru')
    expect(saves()).toBe(1)
  })

  it('slower than the old record keeps it and shows it', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, best: { tumpuk: 0, tangkep: 0, cocokin: 5, gabung: 0 }, pecahinTotal: 0, gabung: null }))
    const w = mountGame()
    const before = saves()
    await click(w, 0)
    vi.advanceTimersByTime(9000)
    await click(w, pairOf(0))
    vi.advanceTimersByTime(200)
    await solveAll(w)
    vi.advanceTimersByTime(700)
    await w.vm.$nextTick()
    expect(tp('mg-record').text()).toBe('Rekor 5 dtk')
    expect(stored().best.cocokin).toBe(5)
    expect(saves()).toBe(before)
  })

  it('a run under 1 s is rounded up to 1 dtk', async () => {
    const w = mountGame()
    await solveAll(w)
    vi.advanceTimersByTime(700)
    await w.vm.$nextTick()
    expect(tp('mg-result').text()).toContain('1 dtk')
    expect(stored().best.cocokin).toBe(1)
  })

  it('time stops while in background and resumes after resume', async () => {
    const w = mountGame()
    await click(w, 0)
    vi.advanceTimersByTime(2000)
    setHidden(true)
    await w.vm.$nextTick()
    expect(tp('mg-pause').exists()).toBe(true)
    vi.advanceTimersByTime(60000)
    await w.vm.$nextTick()
    expect(tp('mg-stat-1').text()).toContain('2 dtk')
    setHidden(false)
    await tp('mg-pause').trigger('click')
    expect(tp('mg-pause').exists()).toBe(false)
    vi.advanceTimersByTime(3000)
    await w.vm.$nextTick()
    expect(tp('mg-stat-1').text()).toContain('5 dtk')
  })

  it('no pause layer before the first card or after finishing', async () => {
    const w = mountGame()
    setHidden(true)
    await w.vm.$nextTick()
    expect(tp('mg-pause').exists()).toBe(false)
    setHidden(false)
    await solveAll(w)
    setHidden(true)
    await w.vm.$nextTick()
    expect(tp('mg-pause').exists()).toBe(false)
  })

  it('Main lagi resets the board and nothing runs on its own', async () => {
    const w = mountGame()
    await solveAll(w)
    vi.advanceTimersByTime(700)
    await w.vm.$nextTick()
    vi.advanceTimersByTime(400)
    await w.vm.$nextTick()
    await tp('mg-again').trigger('click')
    await w.vm.$nextTick()
    expect(tp('mg-result').exists()).toBe(false)
    expect(tp('mg-stat-0').text()).toContain('0')
    expect(tp('mg-stat-1').text()).toContain('0 dtk')
    expect(tp('cc-grid').element.querySelectorAll('.done,.open')).toHaveLength(0)
    vi.advanceTimersByTime(5000)
    await w.vm.$nextTick()
    expect(tp('mg-result').exists()).toBe(false)
    expect(tp('mg-stat-1').text()).toContain('0 dtk')
  })

  it('unmounting before the result card timer is clean: no card, no extra save', async () => {
    const w = mountGame()
    await solveAll(w)
    expect(stored().best.cocokin).toBe(1)
    const n = saves()
    w.unmount()
    wrappers = []
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(document.querySelector('[data-test="mg-result"]')).toBeNull()
    expect(saves()).toBe(n)
  })

  it('unmounting during a mismatch wait clears timers', async () => {
    const w = mountGame()
    await click(w, 0)
    await click(w, wrongOf(0))
    w.unmount()
    wrappers = []
    expect(vi.getTimerCount()).toBe(0)
  })

  it('Main lagi during a mismatch wait: nothing from the old round fires', async () => {
    const w = mountGame()
    await click(w, 0)
    await click(w, wrongOf(0))
    vi.advanceTimersByTime(300) // timer goyang 380 & tutup 850 masih nunggu
    w.findComponent(MiniGameStage).vm.$emit('again')
    await w.vm.$nextTick()
    expect(tp('mg-stat-0').text()).toContain('0')
    // ronde baru: kartu yang dibuka nggak boleh ketutup / goyang oleh timer ronde lama
    await click(w, 3)
    vi.advanceTimersByTime(1000)
    await w.vm.$nextTick()
    expect(card(3).classes()).toContain('open')
    expect(tp('cc-grid').element.querySelectorAll('.nope')).toHaveLength(0)
  })

  it('header Waktu matches the result card (11.6 s rounds to 12)', async () => {
    const w = mountGame()
    await click(w, 0)
    vi.advanceTimersByTime(10200)
    await click(w, pairOf(0))
    vi.advanceTimersByTime(200)
    await solveAll(w) // total ±12,6 dtk
    vi.advanceTimersByTime(700)
    await w.vm.$nextTick()
    const secs = tp('mg-result').text().match(/(\d+) dtk/)[1]
    expect(tp('mg-stat-1').text()).toContain(`${secs} dtk`)
  })

  it('header Waktu shows 1 dtk like the card for a run under 1 s', async () => {
    const w = mountGame()
    await solveAll(w)
    vi.advanceTimersByTime(700)
    await w.vm.$nextTick()
    expect(tp('mg-result').text()).toContain('1 dtk')
    expect(tp('mg-stat-1').text()).toContain('1 dtk')
  })

  it('activating a card while paused only resumes (no card opened, no move)', async () => {
    const w = mountGame()
    await click(w, 0)
    setHidden(true)
    await w.vm.$nextTick()
    expect(tp('mg-pause').exists()).toBe(true)
    const b = wrongOf(0)
    await click(w, b)
    expect(tp('mg-pause').exists()).toBe(false)
    expect(card(b).classes()).not.toContain('open')
    expect(tp('mg-stat-0').text()).toContain('0')
    await click(w, b)
    expect(tp('mg-stat-0').text()).toContain('1')
  })

  it('background during the 850 ms mismatch wait: cards still close, lock is released', async () => {
    const w = mountGame()
    const b = wrongOf(0)
    await click(w, 0)
    await click(w, b)
    setHidden(true)
    await w.vm.$nextTick()
    vi.advanceTimersByTime(900)
    await w.vm.$nextTick()
    expect(card(0).classes()).not.toContain('open')
    expect(card(b).classes()).not.toContain('open')
    setHidden(false)
    await tp('mg-pause').trigger('click')
    await click(w, 0)
    expect(card(0).classes()).toContain('open')
    await click(w, pairOf(0))
    expect(tp('mg-stat-0').text()).toContain('2')
  })
})

