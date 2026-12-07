import {
  addHint, addOptions, cleanOption, easeOutQuart, HINT_DEFAULT, labelFit, randomIndex, randomJitter,
  segmentAt, segmentTint, splitPasted, stopRotation, TINTS, wedgePath,
} from './wheel.js'

const rngDari = (list) => { let i = 0; return () => list[i++] }

describe('cleanOption', () => {
  it('rapihin spasi dan potong 40 huruf', () => {
    expect(cleanOption('  Sushi   Tei  ')).toBe('Sushi Tei')
    expect(cleanOption('x'.repeat(50))).toHaveLength(40)
  })
})

describe('addOptions', () => {
  it('lewatin kosong, tolak dobel case-insensitive', () => {
    const r = addOptions([], ['Bakso', ' bakso ', '', 'Soto'])
    expect(r.items.map((i) => [i.id, i.text])).toEqual([[1, 'Bakso'], [2, 'Soto']])
    expect(r.added).toBe(2)
    expect(r.dup).toBe(1)
    expect(r.full).toBe(false)
  })

  it('dobel juga vs item yang out', () => {
    const r = addOptions([{ id: 3, text: 'Soto', out: true }], ['soto', 'Mie'])
    expect(r.dup).toBe(1)
    expect(r.items.at(-1)).toMatchObject({ id: 4, text: 'Mie', out: false })
  })

  it('maksimal 30', () => {
    const items = Array.from({ length: 29 }, (_, i) => ({ id: i + 1, text: `p${i}`, out: false }))
    const r = addOptions(items, ['a', 'b'])
    expect(r.added).toBe(1)
    expect(r.full).toBe(true)
    expect(r.items).toHaveLength(30)
  })

  it('nggak ngubah array input', () => {
    const items = [{ id: 1, text: 'A', out: false }]
    const r = addOptions(items, ['B'])
    expect(r.items).not.toBe(items)
    expect(items).toHaveLength(1)
  })
})

describe('splitPasted', () => {
  it('pecah per baris', () => {
    expect(splitPasted('A\r\nB\n\nC')).toEqual(['A', 'B', '', 'C'])
  })
})

describe('addHint', () => {
  it('lima cabang', () => {
    expect(addHint({ added: 0, dup: 0, full: true }, 30)).toEqual({ text: 'Maksimal 30 pilihan, biar tulisannya masih kebaca.', bad: true })
    expect(addHint({ added: 0, dup: 1, full: false }, 3)).toEqual({ text: 'Udah ada di list.', bad: true })
    expect(addHint({ added: 2, dup: 1, full: false }, 3)).toEqual({ text: '2 masuk, 1 udah ada.', bad: false })
    expect(addHint({ added: 1, dup: 0, full: false }, 1)).toEqual({ text: 'Minimal 2 pilihan biar bisa diputer.', bad: false })
    expect(addHint({ added: 1, dup: 0, full: false }, 2)).toEqual({ text: HINT_DEFAULT, bad: false })
  })
})

describe('segmentTint', () => {
  it('warna selang-seling, potongan terakhir beda dari yang pertama', () => {
    expect(segmentTint(6, 7)).toBe(TINTS[2])
    expect(segmentTint(5, 6)).toBe(TINTS[5])
    expect(segmentTint(0, 1)).toBe(TINTS[0])
  })
})

describe('acak', () => {
  it('randomIndex buang nilai di atas batas', () => {
    expect(randomIndex(3, rngDari([0xFFFFFFFF, 4]))).toBe(1)
  })
  it('randomIndex default masuk rentang', () => {
    for (let i = 0; i < 50; i++) expect(randomIndex(5)).toBeLessThan(5)
  })
  it('randomJitter −0,35..0,35', () => {
    expect(randomJitter(() => 0)).toBeCloseTo(-0.35)
    expect(randomJitter(() => 2 ** 31)).toBeCloseTo(0)
    expect(Math.abs(randomJitter())).toBeLessThanOrEqual(0.35)
  })
})

describe('stopRotation + segmentAt', () => {
  it('jarum selalu nunjuk potongan yang dituju', () => {
    for (let n = 2; n <= 30; n++) {
      for (let index = 0; index < n; index++) {
        for (const from of [0, 123.4, 5000.7, -80]) {
          for (const jitter of [-0.35, 0, 0.35]) {
            const to = stopRotation(from, n, index, jitter)
            expect(segmentAt(to, n)).toBe(index)
            expect(to).toBeGreaterThan(from + 360 * 6 - 1)
          }
        }
      }
    }
  })
})

const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

describe('emoji nggak kepotong', () => {
  it('cleanOption motong per karakter utuh', () => {
    const r = cleanOption('🍜'.repeat(45))
    expect(Array.from(r)).toHaveLength(40)
    expect(LONE.test(r)).toBe(false)
  })
  it('labelFit motong di emoji tanpa pecahan', () => {
    const r = labelFit('🍜'.repeat(40), 6)
    expect(r.text.endsWith('…')).toBe(true)
    expect(LONE.test(r.text)).toBe(false)
  })
})

describe('labelFit', () => {
  it('muat utuh dengan font ngecil, kepanjangan dipotong …', () => {
    const r = labelFit('Bakso Pak Kumis', 6)
    expect(r.text).toBe('Bakso Pak Kumis')
    expect(r.size).toBeLessThan(17)
    expect(labelFit('x'.repeat(40), 6).text.endsWith('…')).toBe(true)
  })
})

describe('wedgePath', () => {
  it('mulai dari tengah ke atas', () => {
    expect(wedgePath(0, 4).startsWith('M200 200 L200 14')).toBe(true)
  })
})

describe('easeOutQuart', () => {
  it('0 → 0, 1 → 1', () => {
    expect(easeOutQuart(0)).toBe(0)
    expect(easeOutQuart(1)).toBe(1)
  })
})
