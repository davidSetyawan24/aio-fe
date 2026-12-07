import { mount } from '@vue/test-utils'
import { encode } from 'uqr'
import { describe, expect, it } from 'vitest'
import WifiQr from './WifiQr.vue'

describe('WifiQr', () => {
  it('render svg dengan viewBox size + 8 dan modul hitam', () => {
    const text = 'WIFI:T:WPA;S:Rumah;P:rahasia123;;'
    const { size } = encode(text, { ecc: 'M', border: 0 })
    const w = mount(WifiQr, { props: { text } })
    const svg = w.find('svg')
    expect(svg.exists()).toBe(true)
    expect(svg.attributes('viewBox')).toBe(`0 0 ${size + 8} ${size + 8}`)
    expect(svg.attributes('role')).toBe('img')
    expect(svg.attributes('aria-label')).toBe('QR WiFi')
    expect(svg.attributes('shape-rendering')).toBe('crispEdges')
    expect(w.find('rect').attributes('fill')).toBe('#fff')
    expect(w.find('path').attributes('fill')).toBe('#000')
  })
  it('emoji nggak error', () => {
    expect(() => mount(WifiQr, { props: { text: 'WIFI:T:nopass;S:Rumah 🏠;;' } })).not.toThrow()
  })
})
