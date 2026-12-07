import { describe, expect, it } from 'vitest'
import { EMOJI, isPair, newDeck } from './cocokin.js'

describe('cocokin lib', () => {
  it('deck has 16 cards, each emoji exactly twice, unique ids', () => {
    const d = newDeck()
    expect(d).toHaveLength(16)
    expect(new Set(d.map((c) => c.id)).size).toBe(16)
    expect(d.map((c) => c.id).sort((a, b) => a - b)).toEqual([...Array(16).keys()])
    for (const e of EMOJI) expect(d.filter((c) => c.e === e)).toHaveLength(2)
  })

  it('fixed rand gives a deterministic order', () => {
    const a = newDeck(() => 0.3).map((c) => c.e)
    const b = newDeck(() => 0.3).map((c) => c.e)
    expect(a).toEqual(b)
    expect(newDeck(() => 0.99).map((c) => c.e)).not.toEqual(a)
  })

  it('real shuffle reorders (rand varies)', () => {
    let n = 0
    const seq = [0.1, 0.9, 0.4, 0.7, 0.2, 0.8, 0.5, 0.3]
    const d = newDeck(() => seq[n++ % seq.length])
    expect(d.map((c) => c.e)).not.toEqual([...EMOJI, ...EMOJI])
  })

  it('isPair needs same emoji and different id', () => {
    expect(isPair({ id: 0, e: '🍜' }, { id: 5, e: '🍜' })).toBe(true)
    expect(isPair({ id: 0, e: '🍜' }, { id: 0, e: '🍜' })).toBe(false)
    expect(isPair({ id: 0, e: '🍜' }, { id: 1, e: '☕' })).toBe(false)
  })
})
