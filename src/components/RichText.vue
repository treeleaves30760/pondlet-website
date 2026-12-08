<script setup lang="ts">
/**
 * Copy with `inline code` marked by backticks. Everything is text; nothing is parsed as markup.
 * Inside code a line may break only at a space: each word (an option, a flag with its `=value`, a
 * path) is one unbreakable piece, so `--path` never ends a line as "-" (base.css, `.w`).
 */
import { computed } from 'vue'

const props = defineProps<{ text: string; tag?: string }>()

const parts = computed(() =>
  props.text.split(/(`[^`]+`)/g).filter(Boolean).map((part) =>
    part.startsWith('`') && part.endsWith('`') ? { code: true, text: part.slice(1, -1), words: part.slice(1, -1).split(/( +)/).filter(Boolean) } : { code: false, text: part, words: [] },
  ),
)
</script>

<template>
  <component :is="tag ?? 'p'">
    <template v-for="(part, i) in parts" :key="i"><code v-if="part.code" class="words"><template v-for="(w, j) in part.words" :key="j"><span v-if="w.trim()" class="w">{{ w }}</span><template v-else>{{ w }}</template></template></code><template v-else>{{ part.text }}</template></template>
  </component>
</template>
