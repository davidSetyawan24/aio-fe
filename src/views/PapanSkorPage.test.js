import { mount } from '@vue/test-utils'
import { clearMatch, loadMatch, newMatch, saveMatch } from '@/lib/scoreboard.js'
import PapanSkorPage from './PapanSkorPage.vue'

const ionRouter = vi.hoisted(() => ({ canGoBack: () => true, back: vi.fn(), navigate: vi.fn(), push: vi.fn() }))
const leave = vi.hoisted(() => ({ cb: null }))
vi.mock('@ionic/vue', async (importOriginal) => ({ ...(await importOriginal()), useIonRouter: () => ionRouter, onIonViewWillLeave: (cb) => { leave.cb = cb } }))

const BoardStub = { name: 'PapanSkorBoard', props: ['match'], emits: ['change', 'exit'], template: '<div data-test="board" />' }
const mk = () => mount(PapanSkorPage, { attachTo: document.body, global: { stubs: { PapanSkorBoard: BoardStub } } })
const board = (w) => w.findComponent(BoardStub)
const scored = (a, b) => ({ ...newMatch(), a: { name: '', score: a }, b: { name: '', score: b } })

beforeEach(() => {
  localStorage.clear()
  leave.cb = null
})

describe('PapanSkorPage', () => {
  it('storage kosong → nggak ada Lagi jalan, nggak ada board', () => {
    const w = mk()
    expect(w.find('[data-test="live"]').exists()).toBe(false)
    expect(board(w).exists()).toBe(false)
    w.unmount()
  })

  it('ada match 12–11 → kartu Lagi jalan, board belum kebuka', () => {
    saveMatch(scored(12, 11))
    const w = mk()
    expect(w.find('[data-test="live"]').exists()).toBe(true)
    expect(w.get('[data-test="live-score-a"]').text()).toBe('12')
    expect(w.get('[data-test="live-name-b"]').text()).toBe('Tim B')
    expect(board(w).exists()).toBe(false)
    w.unmount()
  })

  it('match 0–0 → nggak ada Lagi jalan', () => {
    saveMatch(newMatch())
    const w = mk()
    expect(w.find('[data-test="live"]').exists()).toBe(false)
    w.unmount()
  })

  it('papan mini ikut ketikan, kosong → Tim A', async () => {
    const w = mk()
    expect(w.get('[data-test="mini-a"]').text()).toBe('Tim A')
    await w.get('[data-test="name-a"]').setValue('Andi')
    expect(w.get('[data-test="mini-a"]').text()).toBe('Andi')
    await w.get('[data-test="name-a"]').setValue('')
    expect(w.get('[data-test="mini-a"]').text()).toBe('Tim A')
    w.unmount()
  })

  it('Enter di nama A → fokus ke nama B; Enter di B → blur, nggak mulai', async () => {
    const w = mk()
    const elB = w.get('[data-test="name-b"]').element
    const focus = vi.spyOn(elB, 'focus')
    const blur = vi.spyOn(elB, 'blur')
    await w.get('[data-test="name-a"]').trigger('keydown', { key: 'Enter' })
    expect(focus).toHaveBeenCalledTimes(1)
    await w.get('[data-test="name-b"]').trigger('keydown', { key: 'Enter' })
    expect(blur).toHaveBeenCalledTimes(1)
    expect(board(w).exists()).toBe(false)
    w.unmount()
  })

  it('Enter pas lagi nyusun huruf (IME) diabaikan', async () => {
    const w = mk()
    const focus = vi.spyOn(w.get('[data-test="name-b"]').element, 'focus')
    await w.get('[data-test="name-a"]').trigger('keydown', { key: 'Enter', isComposing: true })
    await w.get('[data-test="name-a"]').trigger('keydown', { key: 'Enter', keyCode: 229 })
    expect(focus).not.toHaveBeenCalled()
    w.unmount()
  })

  it('Mulai → board kebuka dengan match baru & kesimpen', async () => {
    const w = mk()
    await w.get('[data-test="name-a"]').setValue('Andi')
    await w.get('[data-test="start"]').trigger('click')
    const m = board(w).props('match')
    expect(m.a.name).toBe('Andi')
    expect([m.a.score, m.b.score]).toEqual([0, 0])
    expect(loadMatch()).not.toBeNull()
    w.unmount()
  })

  it('Mulai & Lanjutin nge-blur elemen yang fokus', async () => {
    const focused = { el: null }
    Object.defineProperty(document, 'activeElement', { get: () => focused.el, configurable: true })
    try {
      const w = mk()
      const btn = w.get('[data-test="start"]').element
      const blur = vi.spyOn(btn, 'blur')
      focused.el = btn
      await w.get('[data-test="start"]').trigger('click')
      expect(blur).toHaveBeenCalledTimes(1)
      w.unmount()
      saveMatch(scored(5, 4))
      const w2 = mk()
      const r = w2.get('[data-test="resume"]').element
      const blur2 = vi.spyOn(r, 'blur')
      focused.el = r
      await w2.get('[data-test="resume"]').trigger('click')
      expect(blur2).toHaveBeenCalledTimes(1)
      w2.unmount()
    } finally {
      delete document.activeElement
    }
  })

  it('board change → prop ke-update & kesimpen', async () => {
    const w = mk()
    await w.get('[data-test="start"]').trigger('click')
    const m = scored(3, 1)
    board(w).vm.$emit('change', m)
    await w.vm.$nextTick()
    expect(board(w).props('match')).toEqual(m)
    expect(loadMatch()).toEqual(m)
    w.unmount()
  })

  it('board exit → board ilang, Lagi jalan muncul (skor > 0)', async () => {
    const w = mk()
    await w.get('[data-test="start"]').trigger('click')
    board(w).vm.$emit('change', scored(2, 0))
    board(w).vm.$emit('exit')
    await w.vm.$nextTick()
    expect(board(w).exists()).toBe(false)
    expect(w.find('[data-test="live"]').exists()).toBe(true)
    w.unmount()
  })

  it('Buang → kartu ilang & storage kosong', async () => {
    saveMatch(scored(5, 4))
    const w = mk()
    await w.get('[data-test="drop"]').trigger('click')
    expect(w.find('[data-test="live"]').exists()).toBe(false)
    expect(localStorage.getItem('aio-papan-skor')).toBeNull()
    w.unmount()
  })

  it('Lanjutin → board kebuka', async () => {
    saveMatch(scored(5, 4))
    const w = mk()
    await w.get('[data-test="resume"]').trigger('click')
    expect(board(w).exists()).toBe(true)
    w.unmount()
  })

  it('keluar halaman → board ketutup, storage tetep', async () => {
    const w = mk()
    await w.get('[data-test="start"]').trigger('click')
    expect(board(w).exists()).toBe(true)
    leave.cb()
    await w.vm.$nextTick()
    expect(board(w).exists()).toBe(false)
    expect(loadMatch()).not.toBeNull()
    clearMatch()
    w.unmount()
  })
})
