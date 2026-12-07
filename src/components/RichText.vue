<script setup lang="ts">
/** Copy with `inline code` marked by backticks. Everything is text; nothing is parsed as markup. */
import { computed } from 'vue'

const props = defineProps<{ text: string; tag?: string }>()

const parts = computed(() =>
  props.text.split(/(`[^`]+`)/g).filter(Boolean).map((part) =>
    part.startsWith('`') && part.endsWith('`') ? { code: true, text: part.slice(1, -1) } : { code: false, text: part },
  ),
)
</script>

<template>
  <component :is="tag ?? 'p'">
    <template v-for="(part, i) in parts" :key="i"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
  </component>
</template>
