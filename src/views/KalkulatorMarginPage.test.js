import { mount } from '@vue/test-utils'
import { copyToClipboard } from '@/lib/clipboard.js'
import { showToast } from '@/lib/personalForm.js'
import KalkulatorMarginPage from './KalkulatorMarginPage.vue'

const ionRouter = vi.hoisted(() => ({ canGoBack: () => true, back: vi.fn(), navigate: vi.fn(), push: vi.fn() }))
vi.mock('@ionic/vue', async (importOriginal) => ({ ...(await importOriginal()), useIonRouter: () => ionRouter }))
vi.mock('@/lib/clipboard.js', () => ({ copyToClipboard: vi.fn(async () => true) }))
vi.mock('@/lib/personalForm.js', () => ({ showToast: vi.fn() }))

const mk = () => mount(KalkulatorMarginPage)
async function type(w, test, text) {
  const el = w.get(`[data-test="${test}"]`)
  el.element.value = text
  await el.trigger('input')
  return el
}
const t = (w, sel) => w.get(sel).text()
const chip = (w, label) => w.findAll('[data-test="chip"]').find((c) => c.text() === label)

beforeEach(() => {
  copyToClipboard.mockReset().mockResolvedValue(true)
  showToast.mockReset()
})

describe('KalkulatorMarginPage', () => {
  it('kosong → Isi modalnya dulu', () => {
    const w = mk()
    expect(t(w, '[data-test="empty"]')).toContain('Isi modalnya dulu')
    expect(w.find('[data-test="card-margin"]').exists()).toBe(false)
  })

  it('modal diformat pas ngetik', async () => {
    const w = mk()
    const el = await type(w, 'modal', '30000')
    expect(el.element.value).toBe('30.000')
  })

  it('persen masih kosong → Mau untung berapa persen?', async () => {
    const w = mk()
    await type(w, 'modal', '30000')
    expect(t(w, '[data-test="empty"]')).toContain('Mau untung berapa persen?')
  })

  it('modal + chip 30% → kartu margin & markup', async () => {
    const w = mk()
    await type(w, 'modal', '30000')
    await chip(w, '30%').trigger('click')
    expect(w.get('[data-test="pct"]').element.value).toBe('30')
    expect(chip(w, '30%').classes()).toContain('on')
    const m = w.get('[data-test="card-margin"]')
    expect(m.get('[data-test="price"]').text()).toBe('Rp42.857')
    expect(m.get('[data-test="profit"]').text()).toBe('Rp12.857')
    expect(m.get('[data-test="round"]').text()).toContain('Dibulatin Rp43.000 · margin 30,2%')
    const k = w.get('[data-test="card-markup"]')
    expect(k.get('[data-test="price"]').text()).toBe('Rp39.000')
    expect(k.get('[data-test="profit"]').text()).toBe('Rp9.000')
    expect(k.get('[data-test="round"]').text()).toContain('Rp39.000 · udah bulat')
    expect(t(w, '[data-test="legend"]')).toContain('Pembulatan selalu ke atas per Rp1.000')
  })

  it('persen dibersihin (titik jadi koma, 1 desimal)', async () => {
    const w = mk()
    const el = await type(w, 'pct', '27.55')
    expect(el.element.value).toBe('27,5')
  })

  it('100% → margin nggak bisa, markup tetep', async () => {
    const w = mk()
    await type(w, 'modal', '30000')
    await type(w, 'pct', '100')
    expect(t(w, '[data-test="cant"]')).toContain('Margin nggak bisa 100% atau lebih')
    expect(w.get('[data-test="card-margin"]').find('[data-test="price"]').exists()).toBe(false)
    expect(w.get('[data-test="card-markup"]').get('[data-test="price"]').text()).toBe('Rp60.000')
  })

  it('info ikut tab persen', () => {
    const info = t(mk(), '[data-test="info"]')
    expect(info).toContain('Cocok buat nentuin harga jual dari target untung')
    expect(info).toContain('Jual = Modal ÷ (1 − %)')
    expect(info).toContain('Jual = Modal × (1 + %)')
  })

  it('tab harga jual → untung, margin, markup', async () => {
    const w = mk()
    await type(w, 'modal', '30000')
    await w.get('[data-test="seg-sell"]').trigger('click')
    expect(t(w, '[data-test="info"]')).toContain('Cocok buat ngecek harga')
    expect(t(w, '[data-test="empty"]')).toContain('Isi harga jualnya')
    await type(w, 'sell', '50000')
    const c = w.get('[data-test="card-sell"]')
    expect(c.get('[data-test="result-label"]').text()).toBe('Untung')
    expect(c.get('[data-test="profit"]').text()).toBe('Rp20.000')
    expect(c.get('[data-test="marginPct"]').text()).toBe('40%')
    expect(c.get('[data-test="markupPct"]').text()).toBe('66,7%')
    expect(w.find('[data-test="legend"]').exists()).toBe(false)
  })

  it('harga jual di bawah modal → rugi', async () => {
    const w = mk()
    await type(w, 'modal', '30000')
    await w.get('[data-test="seg-sell"]').trigger('click')
    await type(w, 'sell', '25000')
    const c = w.get('[data-test="card-sell"]')
    expect(c.get('[data-test="result-label"]').text()).toBe('Rugi')
    expect(c.get('[data-test="profit"]').text()).toBe('Rp5.000')
    expect(c.get('[data-test="marginPct"]').text()).toBe('−20%')
    expect(t(w, '[data-test="legend"]')).toContain('jadi lo rugi')
  })

  it('ganti tab nggak ngereset persen', async () => {
    const w = mk()
    await type(w, 'pct', '30')
    await w.get('[data-test="seg-sell"]').trigger('click')
    await w.get('[data-test="seg-pct"]').trigger('click')
    expect(w.get('[data-test="pct"]').element.value).toBe('30')
  })

  it('Salin nyalin harga yang dibulatin', async () => {
    const w = mk()
    await type(w, 'modal', '30000')
    await type(w, 'pct', '30')
    await w.get('[data-test="card-margin"]').get('[data-test="copy"]').trigger('click')
    await vi.waitFor(() => expect(showToast).toHaveBeenCalledWith('Rp43.000 disalin'))
    expect(copyToClipboard).toHaveBeenCalledWith('Rp43.000')
  })

  it('angka gede: panjang teksnya dioper ke CSS biar hurufnya ngecil, nggak kepotong', async () => {
    const w = mk()
    await type(w, 'modal', '300000')
    await type(w, 'pct', '30')
    const price = w.get('[data-test="card-margin"]').get('[data-test="price"]')
    expect(price.text()).toBe('Rp428.571')
    expect(price.attributes('style')).toContain('--len: 9')
    const profit = w.get('[data-test="card-margin"]').get('[data-test="profit"]')
    expect(profit.attributes('style')).toContain(`--len: ${profit.text().length}`)
  })

  it('salin gagal → toast jujur', async () => {
    copyToClipboard.mockResolvedValue(false)
    const w = mk()
    await type(w, 'modal', '30000')
    await type(w, 'pct', '30')
    await w.get('[data-test="card-markup"]').get('[data-test="copy"]').trigger('click')
    await vi.waitFor(() => expect(showToast).toHaveBeenCalledWith('Gagal nyalin. Salin manual ya.'))
  })
})
