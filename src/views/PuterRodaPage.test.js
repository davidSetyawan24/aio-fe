import { mount } from '@vue/test-utils'
import { SPIN_MS_REDUCED, runSpin } from '@/lib/wheelSpin.js'
import { segmentAt } from '@/lib/wheel.js'
import PuterRodaWheel from '@/components/PuterRodaWheel.vue'
import PuterRodaPage from './PuterRodaPage.vue'

const ionRouter = vi.hoisted(() => ({ canGoBack: () => true, back: vi.fn(), navigate: vi.fn(), push: vi.fn() }))
const leave = vi.hoisted(() => ({ cb: null }))
vi.mock('@ionic/vue', async (importOriginal) => ({ ...(await importOriginal()), useIonRouter: () => ionRouter, onIonViewWillLeave: (cb) => { leave.cb = cb } }))
const pick = vi.hoisted(() => ({ index: 1 }))
vi.mock('@/lib/wheel.js', async (importOriginal) => ({ ...(await importOriginal()), randomIndex: () => pick.index }))
vi.mock('@/lib/wheelSpin.js', async (importOriginal) => ({ ...(await importOriginal()), runSpin: vi.fn() }))

let handles
function instantSpin() {
  runSpin.mockImplementation(({ to, onFrame }) => {
    onFrame(to)
    const h = { done: Promise.resolve(), finish: vi.fn(), cancel: vi.fn() }
    handles.push(h)
    return h
  })
}
function heldSpin() {
  runSpin.mockImplementation(({ to, onFrame }) => {
    let resolve
    const h = { done: new Promise((r) => (resolve = r)), finish: vi.fn(() => { onFrame(to); resolve() }), cancel: vi.fn(), end: () => { onFrame(to); resolve() } }
    handles.push(h)
    return h
  })
}
const flush = async () => { for (let i = 0; i < 4; i++) await Promise.resolve() }

const mk = () => mount(PuterRodaPage, { attachTo: document.body })
async function add(w, text) {
  const el = w.get('[data-test="input"]')
  el.element.value = text
  await el.trigger('keydown', { key: 'Enter' })
}
const chips = (w) => w.findAll('[data-test="chip"]')
const label = (w) => w.get('[data-test="count"]').text()

beforeEach(() => {
  handles = []
  leave.cb = null
  pick.index = 1
  runSpin.mockReset()
  instantSpin()
  Element.prototype.scrollIntoView = vi.fn()
})

async function three(w) {
  for (const t of ['A', 'B', 'C']) await add(w, t)
}

describe('PuterRodaPage', () => {
  it('kosong → Isi pilihannya dulu, tanpa tombol Puter', () => {
    const w = mk()
    expect(w.get('[data-test="empty"]').text()).toContain('Isi pilihannya dulu')
    expect(w.find('[data-test="spin"]').exists()).toBe(false)
    w.unmount()
  })

  it('ketik + Enter → 1 chip, input kosong, Tambah 1 lagi; isComposing diabaikan', async () => {
    const w = mk()
    await add(w, 'Sushi Tei')
    expect(chips(w)).toHaveLength(1)
    expect(w.get('[data-test="input"]').element.value).toBe('')
    expect(w.get('[data-test="empty"]').text()).toContain('Tambah 1 lagi')
    const el = w.get('[data-test="input"]')
    el.element.value = 'Bakso'
    await el.trigger('keydown', { key: 'Enter', isComposing: true })
    expect(chips(w)).toHaveLength(1)
    w.unmount()
  })

  it('dobel → hint; paste banyak baris', async () => {
    const w = mk()
    await add(w, 'A')
    await add(w, 'a')
    expect(w.get('[data-test="hint"]').text()).toBe('Udah ada di list.')
    const w2 = mk()
    const ev = new Event('paste', { bubbles: true, cancelable: true })
    ev.clipboardData = { getData: () => 'A\nB\nA' }
    w2.get('[data-test="input"]').element.dispatchEvent(ev)
    await flush()
    expect(chips(w2)).toHaveLength(2)
    expect(w2.get('[data-test="hint"]').text()).toBe('2 masuk, 1 udah ada.')
    expect(ev.defaultPrevented).toBe(true)
    w.unmount()
    w2.unmount()
  })

  it('3 opsi → Puter → pemenang sesuai pilihan acak', async () => {
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    await flush()
    expect(w.get('[data-test="winner"]').text()).toBe('B')
    expect(w.get('[data-test="result"]').text()).toContain('Dari 3 pilihan')
    expect(w.find('[data-test="spin"]').exists()).toBe(false)
    w.unmount()
  })

  it('Puter dipencet 2x sebelum selesai → runSpin sekali', async () => {
    heldSpin()
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    expect(w.get('[data-test="spin"]').text()).toContain('Lagi muter')
    await w.get('[data-test="spin"]').trigger('click')
    expect(runSpin).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('Buang & puter lagi → dibuang, muter lagi; sisa satu → Tinggal satu nih; Balikin semua', async () => {
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    await flush()
    pick.index = 0
    await w.get('[data-test="drop"]').trigger('click')
    await flush()
    expect(label(w)).toContain('2 di roda · 1 dibuang')
    expect(chips(w).find((c) => c.text().startsWith('B')).classes()).toContain('out')
    expect(runSpin).toHaveBeenCalledTimes(2)
    expect(w.get('[data-test="winner"]').text()).toBe('A')
    await w.get('[data-test="drop"]').trigger('click')
    await flush()
    expect(w.get('[data-test="result"]').text()).toContain('Tinggal satu nih')
    expect(w.get('[data-test="winner"]').text()).toBe('C')
    await w.get('[data-test="restore"]').trigger('click')
    expect(label(w)).toBe('3 di roda')
    expect(w.find('[data-test="result"]').exists()).toBe(false)
    w.unmount()
  })

  it('hapus chip pemenang → hasil hilang', async () => {
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    await flush()
    await chips(w)[1].get('[data-test="del"]').trigger('click')
    expect(w.find('[data-test="result"]').exists()).toBe(false)
    expect(chips(w)).toHaveLength(2)
    w.unmount()
  })

  it('hapus sampai kurang dari 2 pas ada hasil → hasil hilang', async () => {
    const w = mk()
    await add(w, 'A')
    await add(w, 'B')
    await w.get('[data-test="spin"]').trigger('click')
    await flush()
    await chips(w)[0].get('[data-test="del"]').trigger('click')
    expect(w.find('[data-test="result"]').exists()).toBe(false)
    expect(w.get('[data-test="empty"]').text()).toContain('Tambah 1 lagi')
    w.unmount()
  })

  it('30 opsi → tombol tambah mati + hint maks', async () => {
    const w = mk()
    for (let i = 0; i < 30; i++) await add(w, `P${i}`)
    expect(w.get('[data-test="add"]').element.disabled).toBe(true)
    const el = w.get('[data-test="input"]')
    el.element.value = 'Lagi'
    await el.trigger('keydown', { key: 'Enter' })
    expect(w.get('[data-test="hint"]').text()).toContain('Maksimal 30')
    w.unmount()
  })

  it('Hapus semua → kosong', async () => {
    const w = mk()
    await three(w)
    await w.get('[data-test="clear"]').trigger('click')
    expect(chips(w)).toHaveLength(0)
    w.unmount()
  })

  it('unmount pas muter → cancel', async () => {
    heldSpin()
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    w.unmount()
    expect(handles[0].cancel).toHaveBeenCalled()
  })

  it('Hapus semua pas hasil tampil → hasil hilang', async () => {
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    await flush()
    expect(w.find('[data-test="result"]').exists()).toBe(true)
    await w.get('[data-test="clear"]').trigger('click')
    expect(w.find('[data-test="result"]').exists()).toBe(false)
    expect(w.find('[data-test="winner"]').exists()).toBe(false)
    w.unmount()
  })

  it('Buang & puter lagi dipencet 2x cepat → runSpin total 2x', async () => {
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    await flush()
    heldSpin()
    const drop = w.get('[data-test="drop"]')
    await drop.trigger('click')
    await drop.trigger('click')
    expect(runSpin).toHaveBeenCalledTimes(2)
    expect(chips(w).filter((c) => c.classes().includes('out'))).toHaveLength(1)
    w.unmount()
  })

  it('tap tengah roda pas muter → runSpin tetap sekali', async () => {
    heldSpin()
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    w.findComponent(PuterRodaWheel).vm.$emit('spin')
    await flush()
    expect(runSpin).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('pindah halaman pas muter → finish dipanggil, pemenang muncul', async () => {
    heldSpin()
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    expect(w.find('[data-test="result"]').exists()).toBe(false)
    leave.cb()
    await flush()
    expect(handles[0].finish).toHaveBeenCalledTimes(1)
    expect(w.get('[data-test="winner"]').text()).toBe('B')
    w.unmount()
  })

  it('paste pas lagi muter ditolak', async () => {
    heldSpin()
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    const ev = new Event('paste', { bubbles: true, cancelable: true })
    ev.clipboardData = { getData: () => 'X\nY' }
    w.get('[data-test="input"]').element.dispatchEvent(ev)
    await flush()
    expect(chips(w)).toHaveLength(3)
    expect(ev.defaultPrevented).toBe(true)
    expect(runSpin).toHaveBeenCalledTimes(1)
    handles[0].end()
    await flush()
    w.unmount()
  })

  it('Enter pas IME nyusun (keyCode 229) nggak nambah & nggak dicegah', async () => {
    const w = mk()
    const el = w.get('[data-test="input"]')
    el.element.value = 'Bakso'
    const ev = new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true })
    el.element.dispatchEvent(ev)
    await flush()
    expect(chips(w)).toHaveLength(0)
    expect(ev.defaultPrevented).toBe(false)
    w.unmount()
  })

  it('gerak dikurangi → 1 putaran & durasi pendek', async () => {
    const orig = window.matchMedia
    const origRect = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = () => ({ top: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, bottom: 5000 })
    window.matchMedia = (q) => ({ matches: q.includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {} })
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    await flush()
    const arg = runSpin.mock.calls[0][0]
    expect(arg.duration).toBe(SPIN_MS_REDUCED)
    expect(arg.to - arg.from).toBeLessThan(720)
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'end' })
    w.unmount()
    Element.prototype.getBoundingClientRect = origRect
    window.matchMedia = orig
  })

  it('jarum berhenti di potongan pemenang', async () => {
    pick.index = 2
    const w = mk()
    await three(w)
    await w.get('[data-test="spin"]').trigger('click')
    await flush()
    const wheel = w.getComponent(PuterRodaWheel)
    expect(segmentAt(wheel.props('rotation'), 3)).toBe(2)
    expect(w.get('[data-test="winner"]').text()).toBe('C')
    w.unmount()
  })

  it('kartu hasil di-scroll (block end) cuma kalau bawahnya lewat batas', async () => {
    const rect = (bottom) => ({ top: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, bottom })
    const orig = Element.prototype.getBoundingClientRect
    for (const [bottom, called] of [[2000, true], [100, false]]) {
      Element.prototype.scrollIntoView = vi.fn()
      Element.prototype.getBoundingClientRect = function () { return this.matches?.('[data-test="result"]') ? rect(bottom) : rect(0) }
      const w = mk()
      await three(w)
      await w.get('[data-test="spin"]').trigger('click')
      await flush()
      if (called) expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'end' }))
      else expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
      w.unmount()
    }
    Element.prototype.getBoundingClientRect = orig
  })
})
