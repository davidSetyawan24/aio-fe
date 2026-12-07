<script setup>
import { computed } from 'vue'
import { encode } from 'uqr'

const props = defineProps({
  text: { type: String, required: true },
})

const QUIET = 4

const qr = computed(() => {
  const { data, size } = encode(props.text, { ecc: 'M', border: 0 })
  let d = ''
  for (let y = 0; y < size; y++) {
    let x = 0
    while (x < size) {
      if (!data[y][x]) { x++; continue }
      const start = x
      while (x < size && data[y][x]) x++
      d += `M${start + QUIET} ${y + QUIET}h${x - start}v1h${-(x - start)}z`
    }
  }
  return { d, full: size + QUIET * 2 }
})
</script>

<template>
  <svg
    class="wifi-qr"
    :viewBox="`0 0 ${qr.full} ${qr.full}`"
    shape-rendering="crispEdges"
    role="img"
    aria-label="QR WiFi"
  >
    <rect width="100%" height="100%" fill="#fff" />
    <path :d="qr.d" fill="#000" />
  </svg>
</template>

<style scoped>
.wifi-qr { display: block; width: 100%; height: auto; aspect-ratio: 1; background: #fff; border-radius: 12px; }
</style>
