import { DOMWrapper, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import GabungGame from './GabungGame.vue'
import { STORAGE_KEY } from '@/lib/miniGame.js'

let wrappers = []
let roCb
let size
let winAdd
let winRemove

const E = () => Array.from({ length: 4 }, () => [0, 0, 0, 0])
const boardWith = (cells) => { const b = E(); cells.forEach(([r, c, v]) => { b[r][c] = v }); return b }
const putSave = (board, score, best = 0, extra = {}) => localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, best: { tumpuk: 0, tangkep: 0, cocokin: 0, gabung: best }, pecahinTotal: 0, gabung: { board, score }, ...extra }))
const putBest = (best) => localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, best: { tumpuk: 0, tangkep: 0, cocokin: 0, gabung: best }, pecahinTotal: 0, gabung: null }))
// papan penuh, cuma geser kiri yang bisa (4+4 di baris bawah). Abis gabung + spawn 2 -> mentok, angka paling gede 16, skor +8
const nearlyStuck = () => [[4, 8, 4, 8], [8, 4, 8, 4], [4, 8, 4, 8], [8, 16, 4, 4]]

const mountGame = async () => {
  if (!document.querySelector('ion-app')) document.body.appendChild(document.createElement('ion-app'))
  const w = mount(GabungGame, { attachTo: document.body })
  wrappers.push(w)
  await w.vm.$nextTick()
  await w.vm.$nextTick()
  return w
}
const tp = (id) => new DOMWrapper(document.body).find(`[data-test="${id}"]`)
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
const live = () => [...document.querySelectorAll('.mg-gb-tile')].filter((e) => !e.classList.contains('mg-gb-dead'))
const all = () => document.querySelectorAll('.mg-gb-tile')
const vals = () => live().map((e) => Number(e.dataset.v)).sort((a, b) => a - b)
const key = async (w, code, init = {}) => {
  const e = new KeyboardEvent('keydown', { code, key: init.key ?? code, bubbles: true, cancelable: true, ...init })
  window.dispatchEvent(e)
  await w.vm.$nextTick()
  return e
}
const ptr = (type, x, y, id = 1, kind = 'touch', button = 0) => {
  const e = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true })
  Object.defineProperty(e, 'pointerId', { value: id })
  Object.defineProperty(e, 'pointerType', { value: kind })
  Object.defineProperty(e, 'button', { value: button })
  return e
}
const swipe = async (w, dx, dy, target) => {
  const el = target ?? tp('gb-root').element
  el.dispatchEvent(ptr('pointerdown', 100, 100))
  tp('gb-root').element.dispatchEvent(ptr('pointerup', 100 + dx, 100 + dy))
  await w.vm.$nextTick()
}
const settle = async (w, ms = 120) => { vi.advanceTimersByTime(ms); await w.vm.$nextTick() }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.useFakeTimers()
  size = { width: 390, height: 700 }
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb) { roCb = cb }
    observe() {}
    disconnect() {}
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ ...size, top: 0, left: 0, right: size.width, bottom: size.height }))
  vi.spyOn(Math, 'random').mockReturnValue(0) // spawn: sel kosong pertama, angka 2
  winAdd = vi.spyOn(window, 'addEventListener')
  winRemove = vi.spyOn(window, 'removeEventListener')
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.querySelector('ion-app')?.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('GabungGame', () => {
  it('new board has two tiles, stats Skor 0 and Rekor from storage', async () => {
    putBest(1234)
    await mountGame()
    expect(live()).toHaveLength(2)
    expect(tp('mg-stat-0').text()).toContain('Skor')
    expect(tp('mg-stat-0').text()).toContain('0')
    expect(tp('mg-stat-1').text()).toContain('Rekor')
    expect(tp('mg-stat-1').text()).toContain('1.234')
    expect(tp('gb-board').attributes('role')).toBe('group')
    expect(tp('gb-root').text()).toContain('Geser pakai jempol (atau panah keyboard)')
    expect(stored()?.gabung ?? null).toBeNull()
  })

  it('sizes the board from the arena: side = min(w-28, h-80, 520), cell/gap per mockup', async () => {
    await mountGame()
    expect(tp('gb-board').element.style.width).toBe('362px')
    size = { width: 900, height: 900 }
    roCb()
    await nextTick()
    expect(tp('gb-board').element.style.width).toBe('520px')
  })

  it('arrow key slides, merges, scores and spawns after 120 ms', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]].map(([r, c, v]) => [r, c, v])), 0)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    expect(tp('mg-stat-0').text()).toContain('4')
    await settle(w)
    expect(vals()).toEqual([2, 4]) // 4 hasil gabung + spawn 2 di sel kosong pertama
    expect(stored().gabung.score).toBe(4)
  })

  it('WASD works too', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    await key(w, 'KeyA')
    await settle(w)
    expect(vals()).toEqual([2, 4])
  })

  it('keys: arrows always preventDefault (except with modifiers), but repeat/modifiers never slide', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    const rep = await key(w, 'ArrowLeft', { repeat: true })
    expect(rep.defaultPrevented).toBe(true) // halaman di belakang nggak boleh ke-scroll, tapi nggak geser
    expect((await key(w, 'ArrowLeft', { metaKey: true })).defaultPrevented).toBe(false)
    expect((await key(w, 'ArrowLeft', { ctrlKey: true })).defaultPrevented).toBe(false)
    expect((await key(w, 'ArrowLeft', { altKey: true })).defaultPrevented).toBe(false)
    await settle(w)
    expect(vals()).toEqual([2, 2])
    const ok = await key(w, 'ArrowLeft')
    expect(ok.defaultPrevented).toBe(true)
  })

  it('swipe >= 24px slides, < 24px does not', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    await swipe(w, -10, 5)
    await settle(w)
    expect(vals()).toEqual([2, 2])
    await swipe(w, -30, 5)
    await settle(w)
    expect(vals()).toEqual([2, 4])
  })

  it('swipe can start outside the board (anywhere in the root) and picks the dominant axis', async () => {
    putSave(boardWith([[0, 0, 2], [1, 0, 2]]), 0)
    const w = await mountGame()
    await swipe(w, 5, -40, tp('gb-foot').element) // atas
    await settle(w)
    expect(vals()).toEqual([2, 4])
  })

  it('only one swipe pointer at a time, second pointer ignored; cancel aborts', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    const root = tp('gb-root').element
    root.dispatchEvent(ptr('pointerdown', 100, 100, 1))
    root.dispatchEvent(ptr('pointerdown', 100, 100, 2))
    root.dispatchEvent(ptr('pointerup', 40, 100, 2))
    await settle(w)
    expect(vals()).toEqual([2, 2])
    root.dispatchEvent(ptr('pointercancel', 40, 100, 1))
    root.dispatchEvent(ptr('pointerup', 40, 100, 1))
    await settle(w)
    expect(vals()).toEqual([2, 2])
    root.dispatchEvent(ptr('pointerdown', 100, 100, 3))
    root.dispatchEvent(ptr('pointerup', 40, 100, 3))
    await settle(w)
    expect(vals()).toEqual([2, 4])
  })

  it('ignores input while the 120 ms animation runs', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2], [3, 3, 4]]), 0)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    const after = stored().gabung
    await key(w, 'ArrowUp') // busy, diabaikan
    expect(stored().gabung).toEqual(after)
    await settle(w)
    await key(w, 'ArrowUp') // udah bebas, geser beneran
    expect(stored().gabung.board).not.toEqual(after.board)
  })

  it('merged tile is animated: the dead tile stays 120 ms then goes, winner gets bump, new tile grows', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    expect(all()).toHaveLength(2) // pemenang + yang mati; kotak baru nyusul abis 120 ms
    expect(document.querySelectorAll('.mg-gb-dead')).toHaveLength(1)
    expect(live()[0].dataset.v).toBe('2') // angka lama dulu
    await settle(w)
    expect(document.querySelectorAll('.mg-gb-dead')).toHaveLength(0)
    expect(document.querySelectorAll('.mg-gb-merged')).toHaveLength(1)
    expect(document.querySelectorAll('.mg-gb-new')).toHaveLength(1)
    expect(all()).toHaveLength(2)
  })

  it('saves board + score every slide, and best.gabung as soon as the record is passed', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0, 3)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    expect(stored().best.gabung).toBe(4)
    expect(stored().gabung.score).toBe(4)
    expect(tp('mg-stat-1').text()).toContain('4')
    await settle(w)
    await key(w, 'ArrowRight')
    expect(stored().gabung.board.flat().filter(Boolean).length).toBe(3)
  })

  it('remounting resumes the board and score', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await settle(w)
    const snap = stored().gabung
    w.unmount()
    wrappers = []
    document.querySelector('ion-app')?.remove()
    await mountGame()
    expect(tp('mg-stat-0').text()).toContain(String(snap.score))
    const flat = live().map((e) => Number(e.dataset.v)).sort((a, b) => a - b)
    expect(flat).toEqual(snap.board.flat().filter(Boolean).sort((a, b) => a - b))
  })

  it('a saved board that cannot move is dropped and a fresh one starts', async () => {
    putSave([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]], 99)
    await mountGame()
    expect(live()).toHaveLength(2)
    expect(stored().gabung).toBeNull()
  })

  it('does not overwrite other game data changed after mount', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    const d = stored()
    d.pecahinTotal = 77
    d.best.tumpuk = 9
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d))
    await key(w, 'ArrowLeft')
    expect(stored().pecahinTotal).toBe(77)
    expect(stored().best.tumpuk).toBe(9)
  })

  it('Ulang with score 0 restarts immediately and clears the save', async () => {
    putSave(boardWith([[0, 0, 2], [3, 3, 4]]), 0)
    await mountGame()
    await tp('gb-again').trigger('click')
    expect(tp('gb-ask').exists()).toBe(false)
    expect(live()).toHaveLength(2)
    expect(stored().gabung).toBeNull()
  })

  it('Ulang with score > 0 asks first; Batal keeps the board, Ulang drops it', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 4]]), 10)
    const w = await mountGame()
    await tp('gb-again').trigger('click')
    const ask = tp('gb-ask')
    expect(ask.attributes('role')).toBe('dialog')
    expect(ask.attributes('aria-modal')).toBe('true')
    expect(ask.text()).toContain('Mulai ulang?')
    expect(ask.text()).toContain('Papan sekarang dibuang.')
    expect(document.activeElement).toBe(tp('gb-ask-no').element)
    await tp('gb-ask-no').trigger('click')
    expect(tp('gb-ask').exists()).toBe(false)
    expect(tp('mg-stat-0').text()).toContain('10')
    await tp('gb-again').trigger('click')
    await tp('gb-ask-yes').trigger('click')
    expect(tp('gb-ask').exists()).toBe(false)
    expect(tp('mg-stat-0').text()).toContain('0')
    expect(live()).toHaveLength(2)
    expect(stored().gabung).toBeNull()
    await w.vm.$nextTick()
  })

  it('tapping the scrim cancels the dialog; swipes and keys are ignored while it is open', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 6)
    const w = await mountGame()
    await tp('gb-again').trigger('click')
    await key(w, 'ArrowLeft')
    await swipe(w, -40, 0, tp('gb-ask').element)
    await settle(w)
    expect(vals()).toEqual([2, 2])
    await tp('gb-ask').trigger('click')
    expect(tp('gb-ask').exists()).toBe(false)
  })

  it('arrow keys with the dialog or the result card open are swallowed (preventDefault) without sliding', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 6)
    const w = await mountGame()
    await tp('gb-again').trigger('click')
    expect((await key(w, 'ArrowLeft')).defaultPrevented).toBe(true)
    await settle(w)
    expect(vals()).toEqual([2, 2])
  })

  it('Escape with the dialog open closes only the dialog, and does not exit the game', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 6)
    const w = await mountGame()
    await tp('gb-again').trigger('click')
    await key(w, 'Escape', { key: 'Escape' })
    expect(tp('gb-ask').exists()).toBe(false)
    expect(w.emitted('exit')).toBeUndefined()
    await key(w, 'Escape', { key: 'Escape' })
    expect(w.emitted('exit')).toHaveLength(1)
  })

  it('Ulang during the animation cancels it and gives a clean board', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await tp('gb-again').trigger('click') // skor 4 > 0 -> dialog
    await tp('gb-ask-yes').trigger('click')
    expect(document.querySelectorAll('.mg-gb-dead')).toHaveLength(0)
    expect(live()).toHaveLength(2)
    await settle(w, 1000)
    expect(live()).toHaveLength(2)
    expect(tp('mg-result').exists()).toBe(false)
  })

  it('stuck: save cleared at once, result card after 120 + 500 ms with top number and record', async () => {
    putSave(nearlyStuck(), 100, 100)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    expect(stored().gabung).toBeNull()
    expect(stored().best.gabung).toBe(108)
    expect(tp('mg-result').exists()).toBe(false)
    await settle(w, 119)
    expect(tp('mg-result').exists()).toBe(false)
    await settle(w, 1 + 499)
    expect(tp('mg-result').exists()).toBe(false)
    await settle(w, 1)
    const r = tp('mg-result')
    expect(r.exists()).toBe(true)
    expect(r.text()).toContain('Mentok!')
    expect(r.text()).toContain('🧩')
    expect(r.text()).toContain('108')
    expect(r.text()).toContain('poin · angka paling gede 16')
    expect(tp('mg-record').text()).toContain('Rekor baru 🎉')
    await key(w, 'ArrowRight') // kunci
    expect(live().length).toBe(16)
  })

  it('stuck without beating the record shows Rekor N, no confetti chip', async () => {
    putSave(nearlyStuck(), 100, 5000)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await settle(w, 700)
    expect(tp('mg-record').text()).toBe('Rekor 5.000')
  })

  it('a record held by this very board counts as new record when stuck without gaining points', async () => {
    // geser kiri cuma ngisi sel kosong (tanpa gabung), spawn 2 -> mentok; skor akhir == skor simpenan == rekor
    const b = [[4, 8, 4, 8], [8, 4, 8, 4], [4, 8, 4, 8], [0, 8, 4, 8]]
    putSave(b, 100, 100)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    expect(stored().gabung).toBeNull()
    await settle(w, 700)
    expect(tp('mg-result').text()).toContain('Mentok!')
    expect(tp('mg-record').text()).toContain('Rekor baru')
  })

  it('same stuck board but the record belongs to another run -> plain Rekor N', async () => {
    putSave([[4, 8, 4, 8], [8, 4, 8, 4], [4, 8, 4, 8], [0, 8, 4, 8]], 100, 5000)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await settle(w, 700)
    expect(tp('mg-record').text()).toBe('Rekor 5.000')
  })

  it('stuck with score 0 and no record shows no Rekor 0 chip', async () => {
    putSave([[4, 8, 4, 8], [8, 4, 8, 4], [4, 8, 4, 8], [0, 8, 4, 8]], 0, 0)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await settle(w, 700)
    expect(tp('mg-result').exists()).toBe(true)
    expect(tp('mg-record').exists()).toBe(false)
  })

  it('new board ids keep growing so old tile nodes are never reused', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await settle(w)
    const oldNodes = [...all()]
    await tp('gb-again').trigger('click')
    await tp('gb-ask-yes').trigger('click')
    const fresh = [...all()]
    expect(fresh).toHaveLength(2)
    fresh.forEach((n) => expect(oldNodes.includes(n)).toBe(false))
  })

  it('a lost pointerup does not freeze swiping: a new primary pointer takes over', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    const root = tp('gb-root').element
    root.dispatchEvent(ptr('pointerdown', 100, 100, 1)) // up-nya nggak pernah dateng
    const second = ptr('pointerdown', 100, 100, 2)
    Object.defineProperty(second, 'isPrimary', { value: true })
    root.dispatchEvent(second)
    root.dispatchEvent(ptr('pointerup', 60, 100, 2))
    await settle(w)
    expect(vals()).toEqual([2, 4])
  })

  it('a non-primary second finger does not take over the swipe', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    const root = tp('gb-root').element
    root.dispatchEvent(ptr('pointerdown', 100, 100, 1))
    const second = ptr('pointerdown', 100, 100, 2)
    Object.defineProperty(second, 'isPrimary', { value: false })
    root.dispatchEvent(second)
    root.dispatchEvent(ptr('pointerup', 60, 100, 2))
    await settle(w)
    expect(vals()).toEqual([2, 2])
  })

  it('lostpointercapture cancels the swipe in progress', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    const root = tp('gb-root').element
    root.dispatchEvent(ptr('pointerdown', 100, 100, 1))
    root.dispatchEvent(ptr('lostpointercapture', 100, 100, 1))
    root.dispatchEvent(ptr('pointerup', 40, 100, 1))
    await settle(w)
    expect(vals()).toEqual([2, 2])
  })

  it('Ulang dialog opened during the stuck wait is closed when the result card appears', async () => {
    putSave(nearlyStuck(), 100, 100)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await settle(w, 130)
    await tp('gb-again').trigger('click')
    expect(tp('gb-ask').exists()).toBe(true)
    await settle(w, 500)
    expect(tp('gb-ask').exists()).toBe(false)
    expect(tp('mg-result').exists()).toBe(true)
  })

  it('Main lagi after stuck starts a clean board and closes the card', async () => {
    putSave(nearlyStuck(), 100, 100)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await settle(w, 700)
    await settle(w, 450) // tombol hasil kekunci 400 ms
    await tp('mg-again').trigger('click')
    expect(tp('mg-result').exists()).toBe(false)
    expect(live()).toHaveLength(2)
    expect(tp('mg-stat-0').text()).toContain('0')
    expect(tp('mg-stat-1').text()).toContain('108')
  })

  it('a second stuck game that does not beat the record is not a record', async () => {
    putSave(nearlyStuck(), 10, 5000)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    await settle(w, 700)
    expect(tp('mg-record').text()).not.toContain('baru')
  })

  it('resize re-measures but keeps tiles', async () => {
    putSave(boardWith([[0, 0, 2], [2, 2, 8]]), 3)
    await mountGame()
    const before = vals()
    size = { width: 300, height: 500 }
    roCb()
    await nextTick()
    expect(vals()).toEqual(before)
    expect(tp('gb-board').element.style.width).toBe('272px')
  })

  it('tile colours: data-v on tile and top class from 1024', async () => {
    putSave(boardWith([[0, 0, 1024], [1, 1, 512]]), 3)
    await mountGame()
    const t = live().find((e) => e.dataset.v === '1024')
    expect(t.classList.contains('mg-gb-top')).toBe(true)
    expect(live().find((e) => e.dataset.v === '512').classList.contains('mg-gb-top')).toBe(false)
  })

  it('unmount is clean: no timers, listeners removed', async () => {
    putSave(boardWith([[0, 0, 2], [0, 1, 2]]), 0)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    w.unmount()
    wrappers = []
    expect(vi.getTimerCount()).toBe(0)
    const added = winAdd.mock.calls.filter((c) => c[0] === 'keydown').length
    const removed = winRemove.mock.calls.filter((c) => c[0] === 'keydown').length
    expect(removed).toBe(added)
  })

  it('unmount while the stuck-card timer is pending leaves no timers and no extra save', async () => {
    putSave(nearlyStuck(), 100, 100)
    const w = await mountGame()
    await key(w, 'ArrowLeft')
    const snap = localStorage.getItem(STORAGE_KEY)
    w.unmount()
    wrappers = []
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(2000)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(snap)
  })
})
