<script setup lang="ts">
/**
 * One frame of the delivery scene at scene time `tau` (see `pond/delivery.ts`): the live, pinned
 * scene draws it every scroll frame; the four stills draw it once each. Pure drawing: everything
 * that moves comes from `sceneAt`.
 */
import { computed } from 'vue'
import KoiArt from '@/pond/KoiArt.vue'
import { lilyPad, padVeins, ring } from '@/pond/geometry'
import { koiAt, speedAt } from '@/pond/path'
import { CARD, PAD, PROMPT, REST, YOU, head, sceneAt } from '@/pond/delivery'
import { useI18n } from '@/i18n'

const props = defineProps<{ tau: number; box: { x: number; y: number; w: number; h: number; ui: number }; id: string; label?: string }>()
const { t } = useI18n()

const s = computed(() => sceneAt(props.tau))
const fish = computed(() => {
  const v = speedAt(head, props.tau)
  return koiAt(head, props.tau, 19, 'kohaku', props.tau * (3 + Math.min(v / 60, 6)), 0.06 + Math.min(v / 1800, 0.2), -10)
})
const chip = computed(() => {
  const p = fish.value.spine[5] ?? REST
  return { x: p.x, y: p.y - 70 }
})
const f1 = (n: number) => n.toFixed(1)
const vb = computed(() => `${f1(props.box.x)} ${f1(props.box.y)} ${f1(props.box.w)} ${f1(props.box.h)}`)
const k = computed(() => f1(props.box.ui))
/** The card and the prompt are wide: their scale is held lower so a phone's crop keeps them whole. */
const kb = computed(() => f1(Math.min(props.box.ui, 1.12)))

/** Width of a label of `n` characters at 22 units (mono, 0.6 em; a Han character 1 em). */
// U+200B (a break opportunity in the Chinese copy) has no width.
const textW = (text: string, size = 22) => [...text].reduce((w, c) => w + (c === '\u200b' ? 0 : (c.codePointAt(0) ?? 0) > 0x2e80 ? size : size * 0.6), 0)
const pill = (text: string, extra = 0) => textW(text) + 36 + extra

/** The ring of the 800 ms quiet: an arc that closes as the quiet runs out. */
function arc(cx: number, cy: number, r: number, u: number): string {
  if (u <= 0) return ''
  if (u >= 1) return ring(cx, cy, r)
  const a = -Math.PI / 2 + u * 2 * Math.PI
  const x = cx + r * Math.cos(a)
  const y = cy + r * Math.sin(a)
  return `M${f1(cx)} ${f1(cy - r)}A${r} ${r} 0 ${u > 0.5 ? 1 : 0} 1 ${f1(x)} ${f1(y)}`
}

/** The bank's top edge and its stones, across far more than any view box shows. */
const bank = (() => {
  let d = 'M-3000 770'
  for (let x = -3000; x < 4000; x += 220) d += `Q${x + 110} ${x % 440 === 0 ? 752 : 784} ${x + 220} 770`
  return `${d}V1400H-3000Z`
})()
const stones = (() => {
  const out: Array<{ cx: number; cy: number; rx: number; ry: number; r: number }> = []
  let seed = 11
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  for (let x = 0; x < 640; x += 24 + rand() * 30) out.push({ cx: x, cy: 26 + rand() * 80, rx: 17 + rand() * 20, ry: 10 + rand() * 11, r: rand() * 60 - 30 })
  // A stone that crosses the tile's edge is drawn again on the other side, so the tiles join.
  const wrapped = out.filter((st) => st.cx < 45 || st.cx > 595).map((st) => ({ ...st, cx: st.cx < 45 ? st.cx + 640 : st.cx - 640 }))
  return [...out, ...wrapped]
})()

const H1 = '[from user]'
const H2 = '[from #review · developer]'
const lines = [H1, H2]
</script>

<template>
  <svg :viewBox="vb" preserveAspectRatio="xMidYMid slice" :role="label ? 'img' : undefined" :aria-labelledby="label ? `${id}-title` : undefined" :aria-hidden="label ? undefined : 'true'" focusable="false">
    <title v-if="label" :id="`${id}-title`">{{ label }}</title>
    <defs>
      <radialGradient :id="`${id}-water`" gradientUnits="userSpaceOnUse" cx="620" cy="360" r="1300">
        <stop offset="0%" stop-color="#22625a" />
        <stop offset="100%" stop-color="#0b2e2b" />
      </radialGradient>
      <radialGradient :id="`${id}-pad`" cx="45%" cy="40%" r="70%">
        <stop offset="0%" stop-color="#6f9c4e" />
        <stop offset="100%" stop-color="#3f6a2e" />
      </radialGradient>
      <pattern :id="`${id}-stones`" patternUnits="userSpaceOnUse" x="0" y="760" width="640" height="140">
        <ellipse v-for="(st, i) in stones" :key="i" :cx="f1(st.cx)" :cy="f1(st.cy)" :rx="f1(st.rx)" :ry="f1(st.ry)" :transform="`rotate(${f1(st.r)} ${f1(st.cx)} ${f1(st.cy)})`" fill="#3b4e4b" stroke="rgb(0 0 0 / 0.3)" stroke-width="2" />
      </pattern>
    </defs>
    <rect x="-3000" y="-2000" width="7000" height="4400" :fill="`url(#${id}-water)`" />

    <!-- #review, where the second message comes from. -->
    <path :d="lilyPad(PAD.x, PAD.y, 46, 2.4)" transform="translate(6 9)" fill="rgb(0 0 0 / 0.25)" />
    <path :d="lilyPad(PAD.x, PAD.y, 46, 2.4)" :fill="`url(#${id}-pad)`" fill-opacity="0.92" stroke="rgb(20 40 16 / 0.35)" />
    <path :d="padVeins(PAD.x, PAD.y, 46, 2.4)" fill="none" stroke="#9cc47a" stroke-width="1" opacity="0.7" />
    <g :transform="`translate(${PAD.x} ${PAD.y + 82}) scale(${k})`"><text class="label" text-anchor="middle">#review</text></g>

    <!-- The ripple where the fish turns to work. -->
    <template v-if="s.ripple >= 0">
      <path v-for="i in 3" :key="`r${i}`" :d="ring(REST.x - 20, REST.y + 10, 14 + Math.max(0, s.ripple - (i - 1) * 0.25) * 70)" fill="none" stroke="#d6ece4" stroke-width="2" :opacity="Math.max(0, 0.7 - Math.max(0, s.ripple - (i - 1) * 0.25) * 0.45)" />
    </template>

    <KoiArt :id="`${id}-fish`" :shape="fish" variety="kohaku" />

    <!-- The bank, your side. -->
    <path :d="bank" fill="#263533" />
    <rect x="-3000" y="760" width="7000" height="640" :fill="`url(#${id}-stones)`" />

    <!-- The two messages, before they gather. -->
    <g v-if="s.m2.o > 0" :transform="`translate(${f1(s.m2.x)} ${f1(s.m2.y)})`" :opacity="f1(s.m2.o)" class="letter">
      <rect x="-26" y="-18" width="52" height="36" rx="6" />
      <path d="M-26 -13L0 4L26 -13" />
    </g>
    <g v-if="s.m1.o > 0" :transform="`translate(${f1(s.m1.x)} ${f1(s.m1.y)})`" :opacity="f1(s.m1.o)" class="letter">
      <rect x="-26" y="-18" width="52" height="36" rx="6" />
      <path d="M-26 -13L0 4L26 -13" />
    </g>
    <g v-if="s.waitingChip > 0" :transform="`translate(${(335 + 392) / 2} 650) scale(${k})`" :opacity="f1(s.waitingChip)" class="chip">
      <rect :x="-pill(t.delivery.scene.waiting) / 2" y="-17" :width="pill(t.delivery.scene.waiting)" height="34" rx="17" />
      <text text-anchor="middle" y="7">{{ t.delivery.scene.waiting }}</text>
    </g>

    <!-- The gathered message: one, each part under its header. -->
    <g v-if="s.card.o > 0" :transform="`translate(${f1(s.card.at.x)} ${f1(s.card.at.y)}) scale(${f1(s.card.scale * Number(kb))})`" :opacity="f1(s.card.o)" class="card">
      <rect :x="-190 * s.card.build - 26 * (1 - s.card.build)" :y="-78 * s.card.build - 18 * (1 - s.card.build)" :width="380 * s.card.build + 52 * (1 - s.card.build)" :height="156 * s.card.build + 36 * (1 - s.card.build)" rx="10" />
      <g v-for="(h, i) in lines" :key="h" :opacity="f1(Math.max(0, Math.min(1, s.card.build * 2.4 - 1.1 - i * 0.6)))">
        <text x="-168" :y="-38 + i * 72" class="card-head">{{ h }}</text>
        <rect x="-168" :y="-24 + i * 72" :width="i ? 250 : 310" height="9" rx="4.5" class="card-bar" />
        <rect x="-168" :y="-9 + i * 72" :width="i ? 170 : 210" height="9" rx="4.5" class="card-bar" />
      </g>
    </g>
    <g v-if="s.gatheredChip > 0" :transform="`translate(${CARD.x} ${CARD.y - 112}) scale(${k})`" :opacity="f1(s.gatheredChip)" class="chip">
      <rect :x="-pill(t.delivery.scene.gathered) / 2" y="-17" :width="pill(t.delivery.scene.gathered)" height="34" rx="17" />
      <text text-anchor="middle" y="7">{{ t.delivery.scene.gathered }}</text>
    </g>

    <!-- The agent's prompt: its input box, above the fish. -->
    <g v-if="s.prompt > 0" :transform="`translate(${PROMPT.x} ${PROMPT.y}) scale(${kb})`" :opacity="f1(s.prompt)" class="prompt">
      <rect x="-230" y="-82" width="460" height="164" rx="12" />
      <text x="-206" y="-44" class="caret">›</text>
      <g :opacity="f1(s.shown)">
        <g v-for="(h, i) in lines" :key="h">
          <text x="-180" :y="-44 + i * 62" class="prompt-text">{{ h }}</text>
          <rect x="-180" :y="-30 + i * 62" :width="i ? 220 : 280" height="8" rx="4" class="prompt-bar" />
        </g>
      </g>
      <g v-if="s.enter > 0" :transform="`translate(160 ${s.enterPressed ? 60 : 56})`" :opacity="f1(s.enter)" class="key" :class="{ pressed: s.enterPressed }">
        <rect x="-58" y="-20" width="116" height="40" rx="8" />
        <text text-anchor="middle" y="7">Enter ⏎</text>
      </g>
    </g>
    <g v-if="s.pastedChip > 0" :transform="`translate(${PROMPT.x - 60} ${PROMPT.y - 118}) scale(${k})`" :opacity="f1(s.pastedChip)" class="chip">
      <rect :x="-pill(t.delivery.scene.pasted) / 2" y="-17" :width="pill(t.delivery.scene.pasted)" height="34" rx="17" />
      <text text-anchor="middle" y="7">{{ t.delivery.scene.pasted }}</text>
    </g>
    <g v-if="s.delivered > 0" :transform="`translate(${PROMPT.x} ${PROMPT.y + 10}) scale(${k})`" :opacity="f1(s.delivered)" class="chip done">
      <rect :x="-pill(t.delivery.scene.delivered, 34) / 2" y="-19" :width="pill(t.delivery.scene.delivered, 34)" height="38" rx="19" />
      <path :d="`M${-pill(t.delivery.scene.delivered, 34) / 2 + 18} 0l6 6l10 -12`" />
      <text :x="-pill(t.delivery.scene.delivered, 34) / 2 + 42" y="7">{{ t.delivery.scene.delivered }}</text>
    </g>

    <!-- The fish's state, and the quiet that must run out before anything goes in. -->
    <g :transform="`translate(${f1(chip.x)} ${f1(chip.y)}) scale(${k})`" class="chip">
      <rect :x="-pill(t.delivery.scene.working, 22) / 2" y="-17" :width="pill(t.delivery.scene.working, 22)" height="34" rx="17" />
      <circle v-if="s.fish === 'working'" :cx="-pill(t.delivery.scene.working, 22) / 2 + 22" cy="0" r="6" class="dot-working" />
      <circle v-else :cx="-pill(t.delivery.scene.working, 22) / 2 + 22" cy="0" r="5.5" class="dot-idle" />
      <text :x="-pill(t.delivery.scene.working, 22) / 2 + 36" y="7">{{ s.fish === 'working' ? t.delivery.scene.working : t.delivery.scene.idle }}</text>
    </g>
    <g v-if="s.quietShown > 0 && s.fish === 'idle'" :transform="`translate(${f1(chip.x)} ${f1(chip.y - 46 * Number(k))}) scale(${k})`" :opacity="f1(s.quietShown)" class="chip quiet">
      <rect :x="-pill(t.delivery.scene.quiet, 34) / 2" y="-17" :width="pill(t.delivery.scene.quiet, 34)" height="34" rx="17" />
      <circle :cx="-pill(t.delivery.scene.quiet, 34) / 2 + 22" cy="0" r="9" class="quiet-track" />
      <path :d="arc(-pill(t.delivery.scene.quiet, 34) / 2 + 22, 0, 9, s.quiet ?? 1)" class="quiet-arc" />
      <text :x="-pill(t.delivery.scene.quiet, 34) / 2 + 40" y="7">{{ t.delivery.scene.quiet }}</text>
    </g>

    <!-- "you", on your bank. -->
    <g :transform="`translate(${YOU.x} ${YOU.y}) scale(${k})`" class="chip you">
      <rect :x="-pill(t.pond.you) / 2 - 6" y="-23" :width="pill(t.pond.you) + 12" height="46" rx="23" />
      <text text-anchor="middle" y="9">{{ t.pond.you }}</text>
    </g>
  </svg>
</template>

<style scoped>
svg {
  display: block;
}

.label {
  fill: #eaf2ec;
  font-family: var(--font-code);
  font-size: 22px;
  font-weight: 600;
}

.chip rect {
  fill: rgb(6 26 24 / 0.88);
  stroke: rgb(214 236 228 / 0.3);
}

.chip text {
  fill: #eef5f1;
  font-family: var(--font-code);
  font-size: 22px;
}

.chip.you text {
  font-family: var(--font-sans);
  font-size: 28px;
  font-weight: 650;
}

.chip.done rect {
  stroke: #9fdccf;
}

.chip.done path {
  fill: none;
  stroke: #9fdccf;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.dot-working {
  fill: #7cc6b9;
}

.dot-idle,
.quiet-track {
  fill: none;
  stroke: #c9dcd5;
  stroke-width: 2.5;
}

.quiet-track {
  stroke: rgb(214 236 228 / 0.25);
}

.quiet-arc {
  fill: none;
  stroke: #9fdccf;
  stroke-width: 3;
  stroke-linecap: round;
}

.letter rect {
  fill: #eef5f1;
  stroke: #7cc6b9;
  stroke-width: 3;
}

.letter path {
  fill: none;
  stroke: #2b6b64;
  stroke-width: 3;
  stroke-linejoin: round;
}

.card > rect {
  fill: #eef5f1;
  stroke: #7cc6b9;
  stroke-width: 3;
}

.card-head {
  fill: #12403b;
  font-family: var(--font-code);
  font-size: 22px;
  font-weight: 650;
}

.card-bar {
  fill: rgb(18 64 59 / 0.18);
}

.prompt > rect {
  fill: #0a1614;
  stroke: rgb(214 236 228 / 0.35);
  stroke-width: 2;
}

.caret {
  fill: #7cc6b9;
  font-family: var(--font-code);
  font-size: 26px;
  font-weight: 700;
}

.prompt-text {
  fill: #e6eeea;
  font-family: var(--font-code);
  font-size: 22px;
}

.prompt-bar {
  fill: rgb(230 238 234 / 0.22);
}

.key rect {
  fill: #1c2d2a;
  stroke: rgb(214 236 228 / 0.5);
  stroke-width: 2;
}

.key text {
  fill: #eef5f1;
  font-family: var(--font-code);
  font-size: 20px;
}

.key.pressed rect {
  fill: #2b6b64;
  stroke: #9fdccf;
}
</style>
