<script setup lang="ts">
/**
 * One koi, drawn from a KoiShape: the same drawing as the pond's, for the scenes that are not the
 * pond (delivery, state tiles, graduation, footer). `part` draws all of it, only the coloured
 * skin, or only the outline that stays when the skin has gone (graduation). Colours are
 * attributes: the fish look the same on every water.
 */
import { computed } from 'vue'
import type { KoiShape } from './geometry'
import type { Variety } from './formation'

const props = withDefaults(defineProps<{ shape: KoiShape; variety: Variety; id: string; part?: 'all' | 'skin' | 'outline'; shadow?: boolean }>(), {
  part: 'all',
  shadow: true,
})

const COLOURS: Record<Variety, { body: string; patch: string; fin: string }> = {
  kohaku: { body: '#f7f5ef', patch: '#d24426', fin: 'rgb(247 245 239 / 0.62)' },
  shiro: { body: '#f4f2ea', patch: '#1d2827', fin: 'rgb(244 242 234 / 0.6)' },
  ogon: { body: '#e5b440', patch: 'rgb(255 248 220 / 0.55)', fin: 'rgb(229 180 64 / 0.62)' },
  asagi: { body: '#9fb9c8', patch: 'rgb(30 50 70 / 0.35)', fin: 'rgb(159 185 200 / 0.6)' },
}
const c = computed(() => COLOURS[props.variety])
</script>

<template>
  <g>
    <path v-if="shadow && part !== 'outline'" :d="shape.body + shape.tail + shape.fins" fill="rgb(0 0 0 / 0.26)" transform="translate(9 13)" />
    <g v-if="part !== 'outline'">
      <path :d="shape.fins + shape.tail" :fill="c.fin" stroke="rgb(255 255 255 / 0.4)" stroke-width="0.7" stroke-linejoin="round" />
      <path :d="shape.body" :fill="c.body" stroke="rgb(10 30 28 / 0.14)" stroke-width="1" />
      <clipPath :id="`${id}-clip`"><path :d="shape.body" /></clipPath>
      <g :clip-path="`url(#${id}-clip)`">
        <path v-for="(d, i) in shape.patches" :key="i" :d="d" :fill="c.patch" />
      </g>
      <path :d="shape.dorsal" fill="rgb(0 0 0 / 0.08)" />
      <path :d="shape.eyes" fill="#1d2827" />
    </g>
    <g v-if="part === 'outline'" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round">
      <path :d="shape.body" />
      <path :d="shape.tail + shape.fins" stroke-width="1.4" />
    </g>
  </g>
</template>
