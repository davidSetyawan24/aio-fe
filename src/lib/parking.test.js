import { parkedLabel, validateNote } from './parking.js'

// 7 Des 2026 14.05 WIB = 07.05 UTC
const at = '2026-12-07T07:05:00Z'
const at2 = (ms) => new Date(new Date(at).getTime() + ms)

describe('parkedLabel', () => {
  it('hari WIB sama: barusan / menit / jam', () => {
    expect(parkedLabel(at, at2(30_000))).toBe('Diparkir 14.05 · barusan')
    expect(parkedLabel(at, at2(12 * 60_000))).toBe('Diparkir 14.05 · 12 menit lalu')
    expect(parkedLabel(at, at2(2 * 3_600_000 + 5 * 60_000))).toBe('Diparkir 14.05 · 2 jam lalu')
  })
  it('waktu di masa depan (jam device meleset) tetep barusan', () => {
    expect(parkedLabel(at, at2(-20_000))).toBe('Diparkir 14.05 · barusan')
  })
  it('kemarin WIB (walau cuma beda 30 menit lewat tengah malem)', () => {
    expect(parkedLabel('2026-12-06T16:50:00Z', new Date('2026-12-06T17:20:00Z'))).toBe('Diparkir kemarin 23.50')
    expect(parkedLabel('2026-12-06T13:10:00Z', new Date('2026-12-07T07:00:00Z'))).toBe('Diparkir kemarin 20.10')
  })
  it('lebih lama: tanggal + bulan singkat', () => {
    expect(parkedLabel('2026-12-05T13:10:00Z', new Date('2026-12-07T07:00:00Z'))).toBe('Diparkir 5 Des 20.10')
    expect(parkedLabel('2026-08-01T01:00:00Z', new Date('2026-12-07T07:00:00Z'))).toBe('Diparkir 1 Agu 08.00')
  })
})

describe('validateNote', () => {
  it('kosong / spasi doang', () => {
    expect(validateNote('')).toBe('Isi dulu posisi parkirnya.')
    expect(validateNote('   ')).toBe('Isi dulu posisi parkirnya.')
    expect(validateNote(null)).toBe('Isi dulu posisi parkirnya.')
  })
  it('maks 100 setelah di-trim', () => {
    expect(validateNote('a'.repeat(100))).toBeNull()
    expect(validateNote(` ${'a'.repeat(100)} `)).toBeNull()
    expect(validateNote('a'.repeat(101))).toBe('Maksimal 100 karakter.')
  })
  it('isi biasa', () => expect(validateNote('P3 B12')).toBeNull())
})
