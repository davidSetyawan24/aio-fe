import { mount } from '@vue/test-utils'
import PuterRodaWheel from './PuterRodaWheel.vue'

const opts = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, text: `Pilihan ${i + 1}` }))
const wheel = (props = {}) =>
  mount(PuterRodaWheel, { props: { options: opts(6), rotation: 0, winnerId: null, spinning: false, kick: 0, celebrate: 0, reduced: false, ...props } })

describe('PuterRodaWheel', () => {
  it('draws one segment and one label per option', () => {
    const w = wheel()
    expect(w.findAll('[data-test="seg"]')).toHaveLength(6)
    expect(w.findAll('[data-test="label"]').map((l) => l.text())).toEqual(opts(6).map((o) => o.text))
  })

  it('renders label text escaped, never as markup', () => {
    const w = wheel({ options: [{ id: 1, text: '<b>x</b>' }, { id: 2, text: 'y' }] })
    expect(w.find('[data-test="label"] b').exists()).toBe(false)
    expect(w.find('[data-test="label"]').text()).toBe('<b>x</b>')
  })

  it('highlights the winner and dims the rest once the wheel stopped', () => {
    const w = wheel({ winnerId: 3 })
    const segs = w.findAll('[data-test="seg"]')
    expect(segs[2].classes()).toContain('win')
    expect(segs[0].classes()).not.toContain('win')
    expect(w.find('[data-test="disc"]').classes()).toContain('dim')
  })

  it('does not dim while spinning', () => {
    const w = wheel({ winnerId: 3, spinning: true })
    expect(w.find('[data-test="disc"]').classes()).not.toContain('dim')
  })

  it('emits spin on hub tap, but not while spinning', async () => {
    const w = wheel()
    await w.find('[data-test="hub"]').trigger('click')
    expect(w.emitted('spin')).toHaveLength(1)
    const s = wheel({ spinning: true })
    await s.find('[data-test="hub"]').trigger('click')
    expect(s.emitted('spin')).toBeUndefined()
  })

  it('shows a grey ghost wheel without hub when empty', () => {
    const w = wheel({ options: [] })
    expect(w.find('[data-test="hub"]').exists()).toBe(false)
    expect(w.findAll('[data-test="seg"]')).toHaveLength(6)
  })

  it('shows one full winning circle for a single option, no hub tap', async () => {
    const w = wheel({ options: opts(1) })
    const segs = w.findAll('[data-test="seg"]')
    expect(segs).toHaveLength(1)
    expect(segs[0].classes()).toContain('win')
    await w.find('[data-test="hub"]').trigger('click')
    expect(w.emitted('spin')).toBeUndefined()
  })

  it('rotates the disc modulo 360', () => {
    expect(wheel({ rotation: 370 }).find('[data-test="disc"]').attributes('transform')).toBe('rotate(10 200 200)')
  })

  it('keeps the pointer at a fixed size and re-plays kick when kick changes', async () => {
    const w = wheel()
    expect(w.find('[data-test="pointer"]').classes()).not.toContain('kick')
    await w.setProps({ kick: 1 })
    expect(w.find('[data-test="pointer"]').classes()).toContain('kick')
    const r = wheel({ reduced: true, kick: 2 })
    expect(r.find('[data-test="pointer"]').classes()).not.toContain('kick')
  })

  it('throws confetti on celebrate unless reduced, then clears it', async () => {
    vi.useFakeTimers()
    const w = wheel()
    await w.setProps({ celebrate: 1 })
    expect(w.find('[data-test="burst"]').element.children).toHaveLength(26)
    vi.advanceTimersByTime(1200)
    await w.vm.$nextTick()
    expect(w.find('[data-test="burst"]').element.children).toHaveLength(0)
    const r = wheel({ reduced: true })
    await r.setProps({ celebrate: 1 })
    expect(r.find('[data-test="burst"]').element.children).toHaveLength(0)
    vi.useRealTimers()
  })
})
