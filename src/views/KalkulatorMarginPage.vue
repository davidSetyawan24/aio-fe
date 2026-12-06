<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <div class="page km-page" :class="{ wide }">
        <PageHeader eyebrow="Kalkulator margin" back-to="/tabs/menu">Hitung untung.<br /><span>Buat penawaran cepet.</span></PageHeader>

        <div class="km-grid">
          <section>
            <div class="km-label">Isi</div>
            <div class="shell rise" style="--i: 2">
              <div class="core">
                <label class="km-field">
                  <span class="k">Modal</span>
                  <span class="km-money">
                    <span class="rp">Rp</span>
                    <input data-test="modal" aria-label="Modal" type="text" inputmode="numeric" autocomplete="off" placeholder="0" enterkeyhint="done" :value="formatAmount(modal)" @input="onRupiah($event, 'modal')" @keydown.enter.prevent="blur" />
                  </span>
                </label>

                <div class="km-seg" :class="{ r: mode === 'sell' }" role="tablist">
                  <i class="km-ind" />
                  <button data-test="seg-pct" role="tab" :aria-selected="mode === 'pct'" :class="{ on: mode === 'pct' }" @click="mode = 'pct'">Mau untung %</button>
                  <button data-test="seg-sell" role="tab" :aria-selected="mode === 'sell'" :class="{ on: mode === 'sell' }" @click="mode = 'sell'">Udah tau harga jual</button>
                </div>

                <div class="km-info" data-test="info">
                  <template v-if="mode === 'pct'">
                    <div class="use"><PhLightbulb :size="17" /><span>Cocok buat nentuin harga jual dari target untung, misal pas diminta penawaran.</span></div>
                    <div class="rows">
                      <div class="km-row"><b>Margin</b><span><code>Jual = Modal ÷ (1 − %)</code><small>Untung dihitung dari harga jual. Pas buat penawaran ke klien / proyek.</small></span></div>
                      <div class="km-row"><b>Markup</b><span><code>Jual = Modal × (1 + %)</code><small>Untung dihitung dari modal. Pas buat harga eceran / reseller.</small></span></div>
                    </div>
                  </template>
                  <template v-else>
                    <div class="use"><PhLightbulb :size="17" /><span>Cocok buat ngecek harga yang udah ada (harga minta klien, harga pasar, hasil nego) masih untung berapa.</span></div>
                    <div class="rows">
                      <div class="km-row"><b>Untung</b><span><code>Jual − Modal</code></span></div>
                      <div class="km-row"><b>Margin</b><span><code>Untung ÷ Jual × 100%</code></span></div>
                      <div class="km-row"><b>Markup</b><span><code>Untung ÷ Modal × 100%</code></span></div>
                    </div>
                  </template>
                </div>

                <div v-show="mode === 'pct'">
                  <label class="km-field">
                    <span class="k">Untung</span>
                    <span class="km-money">
                      <input data-test="pct" aria-label="Untung (persen)" type="text" inputmode="decimal" autocomplete="off" placeholder="0" enterkeyhint="done" :value="pctText" @input="onPercent" @keydown.enter.prevent="blur" />
                      <span class="suf">%</span>
                    </span>
                  </label>
                  <div class="km-chips">
                    <button v-for="c in QUICK_PERCENTS" :key="c" data-test="chip" :class="{ on: pctText === String(c) }" @click="pctText = String(c)">{{ c }}%</button>
                  </div>
                </div>
                <label v-show="mode === 'sell'" class="km-field">
                  <span class="k">Harga jual</span>
                  <span class="km-money">
                    <span class="rp">Rp</span>
                    <input data-test="sell" aria-label="Harga jual" type="text" inputmode="numeric" autocomplete="off" placeholder="0" enterkeyhint="done" :value="formatAmount(sell)" @input="onRupiah($event, 'sell')" @keydown.enter.prevent="blur" />
                  </span>
                </label>
              </div>
            </div>
          </section>

          <section>
            <div class="km-label">Hasil</div>
            <div class="km-res">
              <div v-if="empty" class="km-empty" data-test="empty">{{ empty[0] }}<span>{{ empty[1] }}</span></div>

              <template v-else-if="mode === 'pct'">
                <div class="km-card ink rise" data-test="card-margin">
                  <span class="tag">Margin {{ pctLabel(pct) }}</span>
                  <div class="why">{{ pctLabel(pct) }} dari harga jual</div>
                  <template v-if="quotes.margin">
                    <div class="k2">Harga jual</div>
                    <div class="big" data-test="price" :style="fit(rp(quotes.margin.price))">{{ rp(quotes.margin.price) }}</div>
                    <div class="split">
                      <div><span class="k">Modal</span><b :style="fit(rp(modal))">{{ rp(modal) }}</b></div>
                      <div><span class="k">Untung</span><b class="good" data-test="profit" :style="fit(rp(quotes.margin.profit))">{{ rp(quotes.margin.profit) }}</b></div>
                    </div>
                    <div class="round">
                      <div class="t" data-test="round">
                        <template v-if="quotes.margin.isRound"><b>{{ rp(quotes.margin.rounded) }}</b> <span>· udah bulat</span></template>
                        <template v-else>Dibulatin <b>{{ rp(quotes.margin.rounded) }}</b> <span>· margin {{ pctLabel(quotes.margin.roundedPct) }}</span></template>
                      </div>
                      <button class="copy" data-test="copy" @click="copy(quotes.margin.rounded)"><PhCopy :size="15" weight="bold" />Salin</button>
                    </div>
                  </template>
                  <div v-else class="cant" data-test="cant">Margin nggak bisa 100% atau lebih. Untung nggak mungkin lebih gede dari harga jualnya.</div>
                </div>

                <div class="km-card rise" style="--i: 1" data-test="card-markup">
                  <span class="tag">Markup {{ pctLabel(pct) }}</span>
                  <div class="why">{{ pctLabel(pct) }} dari modal</div>
                  <div class="k2">Harga jual</div>
                  <div class="big" data-test="price" :style="fit(rp(quotes.markup.price))">{{ rp(quotes.markup.price) }}</div>
                  <div class="split">
                    <div><span class="k">Modal</span><b :style="fit(rp(modal))">{{ rp(modal) }}</b></div>
                    <div><span class="k">Untung</span><b class="good" data-test="profit" :style="fit(rp(quotes.markup.profit))">{{ rp(quotes.markup.profit) }}</b></div>
                  </div>
                  <div class="round">
                    <div class="t" data-test="round">
                      <template v-if="quotes.markup.isRound"><b>{{ rp(quotes.markup.rounded) }}</b> <span>· udah bulat</span></template>
                      <template v-else>Dibulatin <b>{{ rp(quotes.markup.rounded) }}</b> <span>· markup {{ pctLabel(quotes.markup.roundedPct) }}</span></template>
                    </div>
                    <button class="copy" data-test="copy" @click="copy(quotes.markup.rounded)"><PhCopy :size="15" weight="bold" />Salin</button>
                  </div>
                </div>
              </template>

              <div v-else class="km-card ink solo rise" data-test="card-sell">
                <span class="tag">{{ check.loss ? 'Rugi' : 'Untung' }}</span>
                <div class="why">jual {{ rp(sell) }} · modal {{ rp(modal) }}</div>
                <div class="k2" data-test="result-label">{{ check.loss ? 'Rugi' : 'Untung' }}</div>
                <div class="big" :class="{ neg: check.loss }" data-test="profit" :style="fit(rp(Math.abs(check.profit)))">{{ rp(Math.abs(check.profit)) }}</div>
                <div class="split">
                  <div><span class="k">Margin · dari harga jual</span><b :class="check.loss ? 'bad' : 'good'" data-test="marginPct" :style="fit(pctLabel(check.marginPct))">{{ pctLabel(check.marginPct) }}</b></div>
                  <div><span class="k">Markup · dari modal</span><b :class="check.loss ? 'bad' : 'good'" data-test="markupPct" :style="fit(pctLabel(check.markupPct))">{{ pctLabel(check.markupPct) }}</b></div>
                </div>
              </div>
            </div>
            <p v-if="!empty && mode === 'pct'" class="km-legend" data-test="legend">Pembulatan selalu ke atas per Rp1.000, biar untungnya nggak kurang dari target.</p>
            <p v-else-if="!empty && check.loss" class="km-legend" data-test="legend">Harga jual lebih kecil dari modal, jadi lo <b>rugi</b>.</p>
          </section>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { IonContent, IonPage } from '@ionic/vue'
import { PhCopy, PhLightbulb } from '@phosphor-icons/vue'
import PageHeader from '@/components/PageHeader.vue'
import { copyToClipboard } from '@/lib/clipboard.js'
import { formatAmount } from '@/lib/duit.js'
import { cleanPercent, cleanRupiah, fromPercent, fromSellPrice, pctLabel, percentValue, QUICK_PERCENTS } from '@/lib/margin.js'
import { useMedia } from '@/lib/media.js'
import { showToast } from '@/lib/personalForm.js'
import { rp } from '@/lib/wallet.js'

const wide = useMedia('(min-width: 1100px)')

// Cuma di memori halaman: keluar dari menu = ilang. Ganti tab nggak ngereset.
const mode = ref('pct')
const modal = ref(0)
const pctText = ref('')
const sell = ref(0)
const nums = { modal, sell }

const pct = computed(() => percentValue(pctText.value))
const quotes = computed(() => fromPercent(modal.value, pct.value))
const check = computed(() => fromSellPrice(modal.value, sell.value))

const empty = computed(() => {
  if (!modal.value) return ['Isi modalnya dulu', 'Hasilnya langsung keluar pas lo ngetik.']
  if (mode.value === 'pct' && !pct.value) return ['Mau untung berapa persen?', 'Ketik angkanya atau tap salah satu pilihan.']
  if (mode.value === 'sell' && !sell.value) return ['Isi harga jualnya', 'Nanti keluar untung, margin, sama markup-nya.']
  return null
})

// Nilai yang udah dibersihin ditulis balik ke kolom, biar huruf / digit kelebihan langsung ilang.
function onRupiah(e, key) {
  nums[key].value = cleanRupiah(e.target.value)
  e.target.value = formatAmount(nums[key].value)
}
function onPercent(e) {
  pctText.value = cleanPercent(e.target.value)
  e.target.value = pctText.value
}
const blur = (e) => e.target.blur()
// Panjang teks angka dioper ke CSS: huruf ngecil sendiri kalau angkanya kepanjangan buat lebar kartu (angka nggak bisa dipotong baris).
const fit = (text) => ({ '--len': text.length })

async function copy(amount) {
  const text = rp(amount)
  showToast((await copyToClipboard(text)) ? `${text} disalin` : 'Gagal nyalin. Salin manual ya.')
}
</script>

<style scoped>
.km-page { padding-bottom: 110px; }
.km-page:not(.wide) { max-width: 620px; }
.km-label { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .16em; color: var(--muted); margin: 22px 8px 10px; }

/* isian */
.km-field { display: block; }
.km-field .k { display: block; font-size: 12.5px; font-weight: 700; color: var(--muted); margin: 0 2px 8px; }
.km-money { display: flex; align-items: baseline; gap: 6px; padding: 14px 18px; border-radius: 18px; background: var(--soft); }
.km-money:focus-within { box-shadow: inset 0 0 0 2px var(--ink); }
.km-money .rp, .km-money .suf { font-size: 22px; font-weight: 800; color: var(--muted); letter-spacing: -0.03em; }
.km-money input { flex: 1; min-width: 0; border: 0; outline: 0; padding: 0; background: transparent; color: var(--text); font: 800 40px var(--ion-font-family); letter-spacing: -0.045em; font-variant-numeric: tabular-nums; }
.km-money input::placeholder { color: var(--muted); opacity: .45; }

.km-seg { position: relative; display: grid; grid-template-columns: 1fr 1fr; padding: 4px; border-radius: 99px; background: var(--soft); margin: 18px 0 16px; }
.km-seg .km-ind { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 4px); border-radius: 99px; background: var(--card); box-shadow: 0 1px 3px rgba(0, 0, 0, .08); transition: transform .45s var(--spring); }
.km-seg.r .km-ind { transform: translateX(100%); }
.km-seg button { position: relative; z-index: 1; height: 40px; border: 0; background: transparent; color: var(--muted); font: 700 13.5px var(--ion-font-family); cursor: pointer; }
.km-seg button.on { color: var(--text); }

.km-info { margin: -4px 0 18px; padding: 14px; border-radius: 18px; background: var(--soft); font-size: 12.5px; font-weight: 600; color: var(--muted); line-height: 1.5; }
.km-info .use { display: flex; gap: 8px; color: var(--text); font-weight: 700; }
.km-info .use svg { flex-shrink: 0; margin-top: 2px; }
.km-info .rows { display: grid; gap: 8px; margin-top: 12px; padding-top: 12px; box-shadow: inset 0 1px 0 var(--hair); }
.km-info .km-row { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 8px; }
.km-info .km-row b { color: var(--text); font-weight: 800; }
.km-info code { font-family: inherit; font-weight: 800; color: var(--text); font-variant-numeric: tabular-nums; }
.km-info small { display: block; font-size: 12px; }

.km-chips { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; margin-top: 10px; }
.km-chips button { height: 36px; padding: 0; border: 0; border-radius: 99px; background: var(--soft); color: var(--text); font: 700 13px var(--ion-font-family); font-variant-numeric: tabular-nums; cursor: pointer; }
.km-chips button.on { background: var(--ink); color: var(--on-ink); }

/* hasil */
.km-res { display: grid; gap: 12px; }
.km-empty { padding: 26px 18px; text-align: center; border-radius: 25px; background: var(--card); box-shadow: 0 0 0 1px var(--hair); font-size: 14.5px; font-weight: 700; }
.km-empty span { display: block; margin-top: 4px; font-size: 12.5px; color: var(--muted); font-weight: 600; }

.km-card { position: relative; overflow: hidden; container-type: inline-size; padding: 20px; border-radius: 25px; background: var(--card); box-shadow: 0 0 0 1px var(--hair), var(--lift); }
.km-card.ink { background: #141410; color: #F3F2EE; box-shadow: none; }
.km-card.ink::before { content: ''; position: absolute; right: -60px; top: -80px; width: 240px; height: 240px; border-radius: 99px; background: radial-gradient(circle, rgba(200, 240, 74, .28), transparent 65%); }
.km-card > * { position: relative; }
.km-card .tag { display: inline-flex; align-items: center; height: 24px; padding: 0 10px; border-radius: 99px; background: var(--soft); color: var(--muted); font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
.km-card.ink .tag { background: rgba(200, 240, 74, .16); color: var(--lime); }
.km-card .why { font-size: 12px; font-weight: 600; margin-top: 8px; color: var(--muted); }
.km-card .k2 { font-size: 12.5px; font-weight: 600; margin-top: 14px; color: var(--muted); }
.km-card.ink .why, .km-card.ink .k2, .km-card.ink .split .k { color: rgba(243, 242, 238, .6); }
.km-card .big { font-size: min(36px, 100cqi / (var(--len, 8) * .58)); font-weight: 800; letter-spacing: -0.045em; line-height: 1.05; font-variant-numeric: tabular-nums; margin-top: 2px; }
.km-card.ink .big { font-size: min(44px, 100cqi / (var(--len, 8) * .58)); color: var(--lime); }
.km-card.ink .big.neg { color: #FF8A73; }
.km-card .split { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
.km-card .split > div { min-width: 0; container-type: inline-size; padding: 12px 14px; border-radius: 16px; background: var(--soft); }
.km-card.ink .split > div { background: rgba(255, 255, 255, .06); }
.km-card .split .k { font-size: 11.5px; font-weight: 600; color: var(--muted); }
.km-card .split b { display: block; font-size: min(19px, 100cqi / (var(--len, 8) * .6)); font-weight: 800; letter-spacing: -0.03em; margin-top: 2px; font-variant-numeric: tabular-nums; }
.km-card .split b.good { color: var(--green); }
.km-card .split b.bad { color: var(--red); }
.km-card.ink .split b.good { color: #7FE0A5; }
.km-card.ink .split b.bad { color: #FF8A73; }
.km-card .round { display: flex; align-items: center; gap: 10px; margin-top: 12px; padding: 10px 6px 0 2px; box-shadow: inset 0 1px 0 rgba(128, 128, 128, .18); font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
.km-card .round .t { flex: 1; min-width: 0; }
.km-card .round .t b { font-weight: 800; white-space: nowrap; }
.km-card .round .t span { color: var(--muted); }
.km-card.ink .round .t span { color: rgba(243, 242, 238, .6); }
.km-card .copy { flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 13px; border: 0; border-radius: 99px; background: var(--ink); color: var(--on-ink); font: 700 13px var(--ion-font-family); cursor: pointer; transition: transform .2s var(--spring); }
.km-card.ink .copy { background: var(--lime); color: var(--lime-ink); }
.km-card .copy:active { transform: scale(.96); }
.km-card .cant { margin-top: 12px; padding: 12px 14px; border-radius: 16px; background: rgba(240, 83, 61, .14); color: #FF8A73; font-size: 13px; font-weight: 700; }
.km-legend { font-size: 12px; font-weight: 600; color: var(--muted); line-height: 1.55; margin: 14px 8px 0; }
.km-legend b { color: var(--text); }

/* PC: isian kiri, hasil kanan (kartu margin & markup sebelahan), tanpa max-width. */
.wide { padding-bottom: 64px; }
.wide .km-grid { display: grid; grid-template-columns: minmax(360px, 1fr) minmax(0, 2fr); gap: 0 28px; align-items: start; }
/* Margin & Markup sebelahan cuma kalau tiap kartu dapet ≥ 320px; kolom hasil sempit (iPad landscape, PC 1100) → numpuk. */
.wide .km-res { grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 20px; }
.wide .km-empty, .wide .km-card.solo { grid-column: 1 / -1; }
.wide .km-card { padding: 26px 28px; }
.wide .km-card .big, .wide .km-card.ink .big { font-size: min(60px, 100cqi / (var(--len, 8) * .58)); }
</style>
