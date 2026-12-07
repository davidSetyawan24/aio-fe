import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MiniGameStage from './MiniGameStage.vue'

const game = { key: 'tumpuk', name: 'Tumpuk', emoji: '🧱', tint: '#C8F04A', desc: 'x', chips: [] }
const stats2 = [{ label: 'Skor', value: 12 }, { label: 'Rekor', value: 30 }]
const result = { emoji: '🏁', title: 'Selesai', value: 42, sub: 'Mantap', recordText: 'Rekor lo 50', isRecord: false }

let wrappers = []
const stage = (props = {}, slots = {}) => {
  const w = mount(MiniGameStage, {
    props: { game, stats: stats2, result: null, paused: false, ...props },
    slots,
    attachTo: document.body,
    global: { stubs: { teleport: true } },
  })
  wrappers.push(w)
  return w
}
const t = (w, id) => w.find(`[data-test="${id}"]`)
const setHidden = (v) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => v })
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  setHidden(false)
})

describe('MiniGameStage', () => {
  it('renders title and stats', () => {
    const w = stage({ stats: [{ label: 'Skor', value: 12 }, { label: 'Rekor', value: 30, hot: true }] })
    expect(t(w, 'mg-title').text()).toBe('🧱 Tumpuk')
    expect(t(w, 'mg-stat-0').text()).toContain('Skor')
    expect(t(w, 'mg-stat-0').text()).toContain('12')
    expect(t(w, 'mg-stat-1').text()).toContain('30')
    expect(t(w, 'mg-stat-0').classes()).not.toContain('mg-hot')
    expect(t(w, 'mg-stat-1').classes()).toContain('mg-hot')
  })

  it('renders one box for one stat', () => {
    const w = stage({ stats: [{ label: 'Skor', value: 1 }] })
    expect(t(w, 'mg-stat-0').exists()).toBe(true)
    expect(t(w, 'mg-stat-1').exists()).toBe(false)
  })

  it('renders slot inside arena', () => {
    const w = stage({}, { default: '<i class="isi">x</i>' })
    expect(t(w, 'mg-arena').find('.isi').exists()).toBe(true)
    expect(w.vm.arena).toBeTruthy()
  })

  it('has no result card when result is null', () => {
    expect(t(stage(), 'mg-result').exists()).toBe(false)
  })

  it('shows result card with record text', () => {
    const w = stage({ result })
    const r = t(w, 'mg-result')
    expect(r.text()).toContain('Selesai')
    expect(r.text()).toContain('42')
    expect(r.text()).toContain('Mantap')
    expect(t(w, 'mg-record').text()).toBe('Rekor lo 50')
  })

  it('shows new record line', () => {
    const w = stage({ result: { ...result, isRecord: true } })
    expect(t(w, 'mg-record').text()).toBe('Rekor baru 🎉')
  })

  it('hides record chip when nothing to say', () => {
    const w = stage({ result: { ...result, recordText: '' } })
    expect(t(w, 'mg-record').exists()).toBe(false)
  })

  it('emits again and exit from result buttons', async () => {
    const w = stage({ result })
    await t(w, 'mg-again').trigger('click')
    await t(w, 'mg-menu').trigger('click')
    expect(w.emitted('again')).toHaveLength(1)
    expect(w.emitted('exit')).toHaveLength(1)
  })

  it('shows pause layer; resumes only on click, pointerdown is swallowed', async () => {
    const w = stage({ paused: true })
    const p = t(w, 'mg-pause')
    expect(p.text()).toContain('Lagi jeda')
    expect(p.text()).toContain('Tap buat lanjut')
    let bubbled = false
    document.body.addEventListener('pointerdown', () => { bubbled = true }, { once: true })
    await p.trigger('pointerdown')
    expect(bubbled).toBe(false)
    expect(w.emitted('resume')).toBeUndefined()
    await p.trigger('click')
    expect(w.emitted('resume')).toHaveLength(1)
  })

  it('has no pause layer when not paused', () => {
    expect(t(stage(), 'mg-pause').exists()).toBe(false)
  })

  it('exits via button and Escape', async () => {
    const w = stage()
    await t(w, 'mg-exit').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('exit')).toHaveLength(2)
  })

  it('ignores held-down Escape and Escape while escBlocked', async () => {
    const w = stage({ escBlocked: true })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('exit')).toBeUndefined()
    await w.setProps({ escBlocked: false })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat: true }))
    expect(w.emitted('exit')).toBeUndefined()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('exit')).toHaveLength(1)
  })

  it('emits background and foreground on visibility change', () => {
    const w = stage()
    setHidden(true)
    expect(w.emitted('background')).toHaveLength(1)
    setHidden(false)
    expect(w.emitted('foreground')).toHaveLength(1)
  })

  it('stops listening after unmount', () => {
    const w = stage()
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    setHidden(true)
    expect(w.emitted('exit')).toBeUndefined()
    expect(w.emitted('background')).toBeUndefined()
  })

  it('result card is a labelled modal dialog', () => {
    const r = t(stage({ result }), 'mg-result')
    expect(r.attributes('role')).toBe('dialog')
    expect(r.attributes('aria-modal')).toBe('true')
    const h2 = r.find('h2')
    expect(h2.attributes('id')).toBeTruthy()
    expect(r.attributes('aria-labelledby')).toBe(h2.attributes('id'))
  })

  it('locks result buttons for 400 ms, then focuses Main lagi', async () => {
    vi.useFakeTimers()
    const w = stage({ result: null })
    await w.setProps({ result })
    await nextTick()
    expect(document.activeElement).not.toBe(t(w, 'mg-again').element)
    await t(w, 'mg-again').trigger('click')
    await t(w, 'mg-menu').trigger('click')
    expect(w.emitted('again')).toBeUndefined()
    expect(w.emitted('exit')).toBeUndefined()
    vi.advanceTimersByTime(400)
    await nextTick()
    expect(document.activeElement).toBe(t(w, 'mg-again').element)
    await t(w, 'mg-again').trigger('click')
    expect(w.emitted('again')).toHaveLength(1)
    vi.useRealTimers()
  })

  it('header exit stays usable while result buttons are locked', async () => {
    vi.useFakeTimers()
    const w = stage({ result: null })
    await w.setProps({ result })
    expect(t(w, 'mg-again').element.closest('.mg-btns').classList.contains('mg-locked')).toBe(true)
    await t(w, 'mg-exit').trigger('click')
    expect(w.emitted('exit')).toHaveLength(1)
    vi.useRealTimers()
  })

  it('unmount within the lock window leaves no error', async () => {
    vi.useFakeTimers()
    const w = stage({ result: null })
    await w.setProps({ result })
    expect(vi.getTimerCount()).toBe(1)
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    expect(vi.getTimerCount()).toBe(0)
    expect(() => vi.advanceTimersByTime(1000)).not.toThrow()
    vi.useRealTimers()
  })
})
