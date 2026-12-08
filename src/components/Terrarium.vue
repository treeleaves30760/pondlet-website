<script setup lang="ts">
/**
 * The graduation as one drawing in one view: a glass terrarium seen three-quarters from the
 * front and above, with review-team's pond lying on its floor in the same projection, so nothing
 * crosses the glass and the pond and the case agree. The geometry and the timeline are in
 * `pond/terrarium.ts` (tested there); `time` is set by the parent (played once in view, "Again"
 * replays; the end under reduced motion and without script).
 *
 * Labels grow so that none is drawn under 11 CSS pixels (`min`, measured from the drawing's
 * width; 0 before the first measurement), and the view box is computed from everything the picture
 * draws at any moment, so the case never paints outside its own box, and is never clipped.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import KoiArt from '@/pond/KoiArt.vue'
import { lilyPad, padVeins, type Point } from '@/pond/geometry'
import type { Team } from '@/content/teamfile'
import {
  corners,
  extent,
  FLOOR,
  floorTeam,
  minLabelSize,
  labelsFor,
  leaderOf,
  lidAt,
  liftAt,
  namedAt,
  plinthFor,
  ROOM,
  shadowFor,
  skinAt,
  up,
  viewBoxFor,
  wireOf,
  X0,
  X1,
  Y0,
  Y1,
} from '@/pond/terrarium'

const props = defineProps<{ team: Team; time: number; words: { roles: string; channels: string; wire: string; limits: string }; limits: string }>()

const pt = (p: Point) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`
const quad = (a: Point, b: Point, c: Point, d: Point) => `M${pt(a)}L${pt(b)}L${pt(c)}L${pt(d)}Z`

const floor = computed(() => floorTeam(props.team))
const plan = computed(() => floor.value.plan)
const fishes = computed(() => floor.value.fish)
const wire = computed(() => wireOf(plan.value, fishes.value))

/** The smallest label size in picture units, from the drawing's measured width. */
const min = ref(0)
const labels = computed(() => labelsFor(plan.value, fishes.value, { wire: props.words.wire }, props.limits, min.value))
const plinth = computed(() => plinthFor(props.limits, min.value))
const box = computed(() => viewBoxFor(extent(fishes.value, labels.value, min.value, props.limits)))
const shadow = computed(() => shadowFor(min.value, props.limits))
const nameLabels = computed(() => labels.value.filter((l) => l.kind === 'name'))
const padLabels = computed(() => labels.value.filter((l) => l.kind === 'pad'))
const wireLabel = computed(() => labels.value.find((l) => l.kind === 'wire') ?? null)
const limitsLabel = computed(() => labels.value.find((l) => l.kind === 'limits') ?? null)

const gravel = (() => {
  const out: Array<{ x: number; y: number; r: number }> = []
  let seed = 3
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < 260; i += 1) {
    const x = X0 + 14 + rand() * (X1 - X0 - 28)
    const y = Y0 + 14 + rand() * (Y1 - Y0 - 28)
    out.push({ x, y, r: 4 + rand() * 7 })
  }
  return out
})()

const lid = computed(() => {
  const l = lidAt(props.time)
  return { d: quad(l.bl, l.br, l.fr, l.fl), front: `M${pt(l.fl)}L${pt(l.fr)}`, frontLow: quad(l.fl, l.fr, { x: l.fr.x, y: l.fr.y + 12 }, { x: l.fl.x, y: l.fl.y + 12 }) }
})
const skins = computed(() => fishes.value.map((f) => ({ f, s: skinAt(f.index, props.time), lift: liftAt(f.index, props.time) })))

const svg = ref<SVGSVGElement | null>(null)
let resize: ResizeObserver | null = null
onMounted(() => {
  if (!svg.value || typeof ResizeObserver === 'undefined') return
  // The drawing is capped in height to fit the screen (GraduateSection): it is drawn at whichever
  // of its width and its height binds, and its labels are sized for that.
  resize = new ResizeObserver(([entry]) => {
    const r = entry?.contentRect
    if (r && r.width > 0 && r.height > 0) min.value = minLabelSize(Math.min(r.width / box.value.w, r.height / box.value.h))
  })
  resize.observe(svg.value)
})
onBeforeUnmount(() => resize?.disconnect())
</script>

<template>
  <svg ref="svg" class="terrarium" :viewBox="`${box.x} ${box.y} ${box.w} ${box.h}`" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="tr-water" cx="50%" cy="45%" r="60%">
        <stop offset="0%" stop-color="#2b7268" />
        <stop offset="100%" stop-color="#123f3a" />
      </radialGradient>
      <radialGradient id="tr-pad" cx="45%" cy="40%" r="70%">
        <stop offset="0%" stop-color="#6f9c4e" />
        <stop offset="100%" stop-color="#3f6a2e" />
      </radialGradient>
      <clipPath id="tr-floor"><rect :x="X0" :y="Y0" :width="X1 - X0" :height="Y1 - Y0" /></clipPath>
    </defs>

    <!-- The plinth under the case, and its shadow. -->
    <ellipse :cx="shadow.cx" :cy="shadow.cy" :rx="shadow.rx" :ry="shadow.ry" fill="rgb(0 0 0 / 0.18)" />
    <path :d="quad(corners.fl, corners.fr, { x: corners.fr.x, y: corners.fr.y + plinth.height }, { x: corners.fl.x, y: corners.fl.y + plinth.height })" class="stand" />
    <path :d="quad(corners.fr, corners.br, { x: corners.br.x, y: corners.br.y + plinth.height }, { x: corners.fr.x, y: corners.fr.y + plinth.height })" class="stand side" />

    <!-- Back and left walls, seen through the front. -->
    <path :d="quad(corners.bl, corners.br, up(corners.br, ROOM), up(corners.bl, ROOM))" class="glass back" />
    <path :d="quad(corners.fl, corners.bl, up(corners.bl, ROOM), up(corners.fl, ROOM))" class="glass side" />

    <!-- The floor: gravel, then the pond, all in the floor's own plane. -->
    <g :transform="FLOOR">
      <rect :x="X0" :y="Y0" :width="X1 - X0" :height="Y1 - Y0" class="floor" />
      <g clip-path="url(#tr-floor)">
        <circle v-for="(g, i) in gravel" :key="i" :cx="g.x.toFixed(0)" :cy="g.y.toFixed(0)" :r="g.r.toFixed(1)" class="pebble" />
      </g>
      <path :d="plan.pond.path" fill="url(#tr-water)" stroke="rgb(0 0 0 / 0.25)" stroke-width="3" />
      <g v-for="(pad, i) in plan.pads" :key="pad.channel">
        <path :d="lilyPad(pad.x, pad.y, pad.r, pad.angle)" fill="url(#tr-pad)" fill-opacity="0.92" stroke="rgb(20 40 16 / 0.35)" />
        <path :d="padVeins(pad.x, pad.y, pad.r, pad.angle)" fill="none" stroke="#9cc47a" stroke-width="1.2" opacity="0.7" />
        <circle v-if="namedAt(1, time) > 0" :cx="pad.x" :cy="pad.y" :r="pad.r + 8" fill="none" stroke="#e9f6f1" stroke-width="3" vector-effect="non-scaling-stroke" :opacity="namedAt(1, time) * (i % 2 ? 0.9 : 1)" />
      </g>
      <path v-if="wire" :d="wire.d" fill="none" class="wire" vector-effect="non-scaling-stroke" :opacity="0.25 + namedAt(2, time) * 0.75" />
      <g v-for="fish in fishes" :key="fish.name" class="outline" :opacity="liftAt(fish.index, time) * 0.95">
        <KoiArt :id="`tr-o-${fish.name}`" :shape="fish.shape" :variety="plan.fish[fish.index]?.variety ?? 'kohaku'" part="outline" />
      </g>
    </g>

    <!-- The skins: drawn on the floor, then lifted up out of the case, fading as they go. -->
    <template v-for="{ f, s, lift } in skins" :key="`skin-${f.name}`">
      <g v-if="s.opacity > 0" :transform="`translate(${s.dx.toFixed(1)} ${s.dy.toFixed(1)})`" :opacity="s.opacity.toFixed(3)">
        <g :transform="FLOOR">
          <KoiArt :id="`tr-s-${f.name}`" :shape="f.shape" :variety="plan.fish[f.index]?.variety ?? 'kohaku'" :shadow="lift === 0" />
        </g>
      </g>
    </template>

    <!-- What stays, named on the things: roles on the outlines, channels on the pads. -->
    <g class="names">
      <!-- A label that had to stand off from what it names is joined to it. -->
      <template v-for="l in [...nameLabels, ...padLabels]" :key="`ld-${l.text}`">
        <path
          v-if="l.leader"
          class="label-leader under"
          :d="`M${pt(l.leader)}L${pt(leaderOf(l, l.leader).from)}`"
          :opacity="namedAt(l.kind === 'name' ? 0 : 1, time)"
        />
        <path
          v-if="l.leader"
          class="label-leader"
          :d="`M${pt(l.leader)}L${pt(leaderOf(l, l.leader).from)}`"
          :opacity="namedAt(l.kind === 'name' ? 0 : 1, time)"
        />
      </template>
      <g v-for="l in nameLabels" :key="`n-${l.text}`" :opacity="namedAt(0, time)">
        <rect :x="(l.x - l.w / 2).toFixed(1)" :y="(l.y - l.h / 2).toFixed(1)" :width="l.w.toFixed(1)" :height="l.h.toFixed(1)" :rx="(l.h / 2).toFixed(1)" />
        <text text-anchor="middle" :x="l.x.toFixed(1)" :y="(l.y + l.size * 0.3).toFixed(1)" :font-size="l.size.toFixed(1)">{{ l.text }}</text>
      </g>
      <g v-for="l in padLabels" :key="`p-${l.text}`" :opacity="namedAt(1, time)">
        <rect v-if="l.leader" :x="(l.x - l.w / 2 - l.size * 0.35).toFixed(1)" :y="(l.y - l.h / 2 - l.size * 0.1).toFixed(1)" :width="(l.w + l.size * 0.7).toFixed(1)" :height="(l.h + l.size * 0.2).toFixed(1)" :rx="((l.h + l.size * 0.2) / 2).toFixed(1)" />
        <text text-anchor="middle" class="pad-name" :x="l.x.toFixed(1)" :y="(l.y + l.size * 0.35).toFixed(1)" :font-size="l.size.toFixed(1)">{{ l.text }}</text>
      </g>
      <g v-if="wireLabel" :opacity="namedAt(2, time)">
        <text text-anchor="middle" class="wire-name" :x="wireLabel.x.toFixed(1)" :y="(wireLabel.y + wireLabel.size * 0.35).toFixed(1)" :font-size="wireLabel.size.toFixed(1)">{{ wireLabel.text }}</text>
      </g>
    </g>

    <!-- The front and right walls, over everything inside. -->
    <path :d="quad(corners.fr, corners.br, up(corners.br, ROOM), up(corners.fr, ROOM))" class="glass right" />
    <path :d="quad(corners.fl, corners.fr, up(corners.fr, ROOM), up(corners.fl, ROOM))" class="glass front" />
    <path :d="`M${pt({ x: corners.fl.x + 60, y: corners.fl.y - 20 })}L${pt({ x: corners.fl.x + 190, y: corners.fl.y - ROOM + 20 })}`" class="shine" />
    <path :d="`M${pt({ x: corners.fl.x + 100, y: corners.fl.y - 20 })}L${pt({ x: corners.fl.x + 200, y: corners.fl.y - 200 })}`" class="shine thin" />
    <path
      :d="`M${pt(corners.fl)}L${pt(up(corners.fl, ROOM))}L${pt(up(corners.fr, ROOM))}L${pt(corners.fr)}M${pt(up(corners.fr, ROOM))}L${pt(up(corners.br, ROOM))}L${pt(corners.br)}M${pt(up(corners.fl, ROOM))}L${pt(up(corners.bl, ROOM))}L${pt(up(corners.br, ROOM))}`"
      class="edges"
    />

    <!-- The lid, swinging shut about its back hinge. -->
    <g class="lid">
      <path :d="lid.d" class="lid-glass" />
      <path :d="lid.frontLow" class="lid-edge" />
      <path :d="lid.front" class="lid-line" />
    </g>

    <!-- The limits, on the plinth. -->
    <g v-if="limitsLabel" :opacity="namedAt(3, time)">
      <text
        v-for="(line, i) in limitsLabel.lines"
        :key="i"
        text-anchor="middle"
        class="limits"
        :x="limitsLabel.x.toFixed(1)"
        :y="(limitsLabel.y - ((limitsLabel.lines.length - 1) * plinth.lineGap) / 2 + i * plinth.lineGap + limitsLabel.size * 0.35).toFixed(1)"
        :font-size="limitsLabel.size.toFixed(1)"
      >
        {{ line }}
      </text>
    </g>
  </svg>
</template>

<style scoped>
.terrarium {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.stand {
  fill: #31423f;
}

.stand.side {
  fill: #263533;
}

.floor {
  fill: #8e8a7c;
}

.pebble {
  fill: #a7a293;
  stroke: rgb(0 0 0 / 0.18);
  stroke-width: 1;
}

.glass {
  stroke: none;
}

.glass.back {
  fill: rgb(124 198 185 / 0.1);
}

.glass.side {
  fill: rgb(124 198 185 / 0.07);
}

.glass.right {
  fill: rgb(124 198 185 / 0.14);
}

.glass.front {
  fill: rgb(124 198 185 / 0.08);
}

.edges {
  fill: none;
  stroke: color-mix(in oklab, var(--teal) 70%, var(--ink));
  stroke-width: 3;
  stroke-linejoin: round;
}

.shine {
  stroke: rgb(255 255 255 / 0.22);
  stroke-width: 16;
  stroke-linecap: round;
}

.shine.thin {
  stroke-width: 5;
}

.lid-glass {
  fill: rgb(124 198 185 / 0.16);
  stroke: color-mix(in oklab, var(--teal) 70%, var(--ink));
  stroke-width: 4;
  stroke-linejoin: round;
}

.lid-edge {
  fill: color-mix(in oklab, var(--teal) 55%, var(--ink));
}

.lid-line {
  stroke: rgb(255 255 255 / 0.5);
  stroke-width: 2;
}

.outline {
  color: #f2fbf8;
}

.wire {
  stroke: #f2fbf8;
  stroke-width: 3;
  stroke-dasharray: 8 7;
}

/* Leaders: a fine light line from a label to its thing. */
.label-leader {
  fill: none;
  stroke: rgb(238 245 241 / 0.75);
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}

.label-leader.under {
  stroke: rgb(6 26 24 / 0.7);
  stroke-width: 3.5;
}

.names rect {
  fill: rgb(6 26 24 / 0.86);
}

/* Set monospaced, so each label's width is known (terrarium.ts measures 0.6 em a character). */
.names text,
.limits {
  fill: #eef5f1;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1, 'CASL' 0;
}

.names .pad-name,
.names .wire-name {
  font-weight: 650;
  paint-order: stroke;
  stroke: rgb(6 26 24 / 0.8);
  stroke-width: 5px;
}
</style>
