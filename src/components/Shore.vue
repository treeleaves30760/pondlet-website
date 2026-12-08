<script setup lang="ts">
/**
 * Where the ground meets the water: the bank's wavy edge, a line of foam, and stones lying in the
 * shallows, seen from above in the pond's drawing language. It is drawn as the ground over the
 * water (the ground's colour and the stones follow the theme; the water is the section's own),
 * so it sits at the top of a stretch of water, or, flipped, at its bottom. The wave stretches
 * with the width; below 1024 px the drawing keeps its scale and is cut at the sides.
 */
defineProps<{ flip?: boolean }>()

/** x, y, rx, ry, tone, angle: the stones along the waterline, in clusters. */
const stones: Array<[number, number, number, number, number, number]> = [
  [96, 54, 26, 15, 0, -8], [134, 60, 16, 10, 2, 12], [162, 50, 20, 12, 1, 0],
  [428, 60, 22, 13, 1, 6], [466, 54, 30, 16, 0, -4], [506, 62, 14, 9, 2, 0],
  [790, 54, 18, 11, 2, -10], [818, 60, 12, 8, 0, 0],
  [1098, 50, 24, 14, 0, 8], [1140, 56, 32, 17, 1, -6], [1184, 48, 16, 10, 2, 0],
  [1378, 56, 20, 12, 1, 4], [1412, 50, 14, 9, 0, 0],
]
const wave = 'C60 44 180 46 300 56S520 54 640 46S860 50 960 56S1180 44 1250 46S1400 52 1440 50'
</script>

<template>
  <svg class="shore" :class="{ flip }" viewBox="0 0 1440 90" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
    <path class="foam" :d="`M0 48${wave}`" transform="translate(0 12)" opacity="0.5" />
    <path class="foam" :d="`M0 48${wave}`" transform="translate(0 5)" />
    <path class="bank" :d="`M0 0V48${wave}V0Z`" />
    <path class="pad" d="M640 80l12-7a14 14 0 1 1-2 13zM1006 74l-11-6a11 11 0 1 0 3 11z" />
    <ellipse
      v-for="(s, i) in stones"
      :key="i"
      :class="`s${s[4]}`"
      :cx="s[0]"
      :cy="s[1]"
      :rx="s[2]"
      :ry="s[3]"
      :transform="s[5] ? `rotate(${s[5]} ${s[0]} ${s[1]})` : undefined"
    />
  </svg>
</template>

<style scoped>
.shore {
  display: block;
  width: 100%;
  height: max(64px, 6.25vw);
  pointer-events: none;
}

/* The far bank: turned end for end, so its stones are not the near bank's mirror image. */
.flip {
  scale: -1 -1;
}

.bank {
  fill: var(--bg);
}

.foam {
  fill: none;
  stroke: rgb(236 246 240 / 0.22);
  stroke-width: 2.5;
}

.pad {
  fill: #3f6a2e;
}

ellipse {
  stroke: var(--stone-edge);
}

.s0 {
  fill: var(--stone-0);
}

.s1 {
  fill: var(--stone-1);
}

.s2 {
  fill: var(--stone-2);
}
</style>
