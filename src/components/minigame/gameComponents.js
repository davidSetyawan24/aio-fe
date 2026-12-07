// key game → komponen. Diisi tiap game jadi; yang belum ada tampil "Segera".
import { defineAsyncComponent } from 'vue'

export const gameComponents = {
  tumpuk: defineAsyncComponent(() => import('./TumpukGame.vue')),
  tangkep: defineAsyncComponent(() => import('./TangkepGame.vue')),
  cocokin: defineAsyncComponent(() => import('./CocokinGame.vue')),
  pecahin: defineAsyncComponent(() => import('./PecahinGame.vue')),
  gabung: defineAsyncComponent(() => import('./GabungGame.vue')),
}
