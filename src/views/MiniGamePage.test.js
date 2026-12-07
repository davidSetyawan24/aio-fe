import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { GAMES, STORAGE_KEY, emptyData } from '@/lib/miniGame.js'
import MiniGamePage from './MiniGamePage.vue'

const ionRouter = vi.hoisted(() => ({ canGoBack: () => true, back: vi.fn(), navigate: vi.fn(), push: vi.fn() }))
const leave = vi.hoisted(() => ({ cb: null, enter: null }))
const games = vi.hoisted(() => ({ gameComponents: {} }))
vi.mock('@ionic/vue', async (importOriginal) => ({ ...(await importOriginal()), useIonRouter: () => ionRouter, onIonViewWillLeave: (cb) => { leave.cb = cb }, onIonViewWillEnter: (cb) => { leave.enter = cb } }))
vi.mock('@/components/minigame/gameComponents.js', () => games)

const Stub = { name: 'GameStub', emits: ['exit'], template: '<div data-test="game" />' }
const mk = () => mount(MiniGamePage, { attachTo: document.body })
const cards = (w) => w.findAll('[data-test="card"]')
const saveBest = (n) => localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...emptyData(), best: { ...emptyData().best, tumpuk: n } }))

beforeEach(() => {
  localStorage.clear()
  leave.cb = null
  leave.enter = null
  games.gameComponents = {}
})

describe('MiniGamePage', () => {
  it('5 kartu urut sesuai GAMES, judul dari mockup', () => {
    const w = mk()
    expect(cards(w).map((c) => c.get('b').text())).toEqual(GAMES.map((g) => g.name))
    expect(w.text()).toContain('Rehat bentar.')
    expect(w.text()).toContain('Biar otak nggak kerja terus.')
    w.unmount()
  })

  it('belum ada game jadi → semua Segera, tap nggak buka apa-apa', async () => {
    const w = mk()
    for (const c of cards(w)) {
      expect(c.text()).toContain('Segera')
      expect(c.attributes('aria-disabled')).toBe('true')
    }
    await cards(w)[0].trigger('click')
    expect(w.find('[data-test="game"]').exists()).toBe(false)
    w.unmount()
  })

  it('game jadi → tanpa Segera, tap buka, emit exit nutup', async () => {
    games.gameComponents = { tumpuk: Stub }
    const w = mk()
    const c = cards(w)[0]
    expect(c.text()).not.toContain('Segera')
    expect(c.attributes('aria-disabled')).toBeUndefined()
    expect(cards(w)[1].text()).toContain('Segera')
    await c.trigger('click')
    expect(w.find('[data-test="game"]').exists()).toBe(true)
    w.findComponent(Stub).vm.$emit('exit')
    await nextTick()
    expect(w.find('[data-test="game"]').exists()).toBe(false)
    w.unmount()
  })

  it('rekor jadi chip, dan ke-update pas balik dari game', async () => {
    games.gameComponents = { tumpuk: Stub }
    saveBest(9)
    const w = mk()
    expect(cards(w)[0].text()).toContain('🏆 Rekor 9 tingkat')
    await cards(w)[0].trigger('click')
    saveBest(12)
    w.findComponent(Stub).vm.$emit('exit')
    await nextTick()
    expect(cards(w)[0].text()).toContain('🏆 Rekor 12 tingkat')
    w.unmount()
  })

  it('keluar dari halaman nutup game yang kebuka', async () => {
    games.gameComponents = { tumpuk: Stub }
    const w = mk()
    await cards(w)[0].trigger('click')
    leave.cb()
    await nextTick()
    expect(w.find('[data-test="game"]').exists()).toBe(false)
    w.unmount()
  })
})
