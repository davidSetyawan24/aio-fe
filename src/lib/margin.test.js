import { cleanPercent, cleanRupiah, fromPercent, fromSellPrice, pctLabel, percentValue, QUICK_PERCENTS } from './margin.js'

describe('fromPercent', () => {
  it('modal 30.000, 30% → margin 42.857 (dibulatin 43.000 · 30,2%), markup 39.000 udah bulat', () => {
    const { margin, markup } = fromPercent(30000, 30)
    expect(margin).toMatchObject({ price: 42857, profit: 12857, rounded: 43000, isRound: false })
    expect(pctLabel(margin.roundedPct)).toBe('30,2%')
    expect(markup).toMatchObject({ price: 39000, profit: 9000, rounded: 39000, isRound: true })
    expect(pctLabel(markup.roundedPct)).toBe('30%')
  })

  it('floating point nggak bikin pembulatan loncat ribuan (10.000 × 10% = 11.000)', () => {
    expect(fromPercent(10000, 10).markup).toMatchObject({ price: 11000, rounded: 11000, isRound: true })
  })

  it('persen desimal 27,5%', () => {
    expect(fromPercent(30000, 27.5).margin.price).toBe(41379)
    expect(fromPercent(30000, 27.5).markup.price).toBe(38250)
  })

  it('100% ke atas → margin null, markup tetep', () => {
    expect(fromPercent(30000, 100)).toMatchObject({ margin: null, markup: { price: 60000, profit: 30000 } })
    expect(fromPercent(30000, 150).margin).toBeNull()
  })
})

describe('fromSellPrice', () => {
  it('modal 30.000 jual 50.000 → untung 20.000, margin 40%, markup 66,7%', () => {
    const r = fromSellPrice(30000, 50000)
    expect(r).toMatchObject({ profit: 20000, loss: false })
    expect(pctLabel(r.marginPct)).toBe('40%')
    expect(pctLabel(r.markupPct)).toBe('66,7%')
  })

  it('jual di bawah modal → rugi, persen negatif', () => {
    const r = fromSellPrice(30000, 25000)
    expect(r).toMatchObject({ profit: -5000, loss: true })
    expect(pctLabel(r.marginPct)).toBe('−20%')
    expect(pctLabel(r.markupPct)).toBe('−16,7%')
  })

  it('jual = modal → untung 0, bukan rugi', () => {
    const r = fromSellPrice(30000, 30000)
    expect(r).toMatchObject({ profit: 0, loss: false })
    expect(pctLabel(r.marginPct)).toBe('0%')
  })
})

describe('input', () => {
  it('cleanPercent', () => {
    expect(cleanPercent('27.55')).toBe('27,5')
    expect(cleanPercent('3,,5')).toBe('3,5')
    expect(cleanPercent('12345')).toBe('1234')
    expect(cleanPercent('a3b0%')).toBe('30')
    expect(cleanPercent('')).toBe('')
  })

  it('percentValue', () => {
    expect(percentValue('27,5')).toBe(27.5)
    expect(percentValue('')).toBe(0)
    expect(percentValue(',')).toBe(0)
  })

  it('cleanRupiah', () => {
    expect(cleanRupiah('30.000')).toBe(30000)
    expect(cleanRupiah('007')).toBe(7)
    expect(cleanRupiah('1234567890123')).toBe(123456789012)
    expect(cleanRupiah('')).toBe(0)
  })

  it('pctLabel −0 jadi 0%', () => expect(pctLabel(-0.01)).toBe('0%'))

  it('pilihan cepat', () => expect(QUICK_PERCENTS).toEqual([10, 20, 25, 30, 40, 50]))
})
