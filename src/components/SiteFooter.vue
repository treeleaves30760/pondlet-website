<script setup lang="ts">
/**
 * The page ends where it began: on the water. A band of the hero's dark water, a single koi
 * drawn in the hero's style crossing it with its rings, the closing line, the note about the
 * stand-ins (which the rest of the page points to with an asterisk), and the links.
 */
import KoiMark from './KoiMark.vue'
import KoiArt from '@/pond/KoiArt.vue'
import { stillKoi } from '@/pond/still'
import { site } from '@/content/site'
import { useI18n } from '@/i18n'

const { t } = useI18n()
/** The site's koi, the same drawing as the pond's, heading off the page. */
const koi = stillKoi(16, 'kohaku', 0.4)
</script>

<template>
  <footer class="site-footer">
    <svg class="shore-line" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path fill="#0e3330" d="M0 60V34C120 20 240 44 360 32S600 14 720 30S960 46 1080 28S1180 22 1200 26V60Z" />
    </svg>
    <div class="water">
      <svg class="crossing" viewBox="0 0 640 120" aria-hidden="true" focusable="false">
        <g fill="none" stroke="rgb(214 236 228 / 0.22)" stroke-width="1.5">
          <ellipse cx="420" cy="62" rx="40" ry="14" />
          <ellipse cx="420" cy="62" rx="74" ry="26" />
          <ellipse cx="420" cy="62" rx="112" ry="40" />
        </g>
        <!-- The site's koi, heading off the page. -->
        <g class="koi" transform="translate(470 58) rotate(-8)">
          <KoiArt id="footer-koi" :shape="koi" variety="kohaku" />
        </g>
      </svg>
      <div class="wrap inner">
        <div class="brand">
          <KoiMark />
          <span class="word">pondlet</span>
        </div>
        <p class="closing">{{ t.footer.closing }}</p>
        <p id="stand-ins" class="note">{{ t.footer.standIns }}</p>
        <ul class="links">
          <li><a :href="site.repo">{{ t.footer.source }}</a></li>
          <li><a :href="site.docs.gettingStarted">{{ t.footer.docs }}</a></li>
          <li><a :href="site.licence">{{ t.footer.licence }}</a></li>
          <li><a :href="site.kohakuTerrarium">{{ t.footer.kt }}</a></li>
          <li><a href="#top">{{ t.footer.top }}</a></li>
        </ul>
        <p class="built">{{ t.footer.built }}</p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
/* The footer is water in both themes, like the first screen. */
.site-footer {
  --ink: #eef5f1;
  --ink-2: #c9dcd5;
  --ink-3: #abc5bd;
  --teal-ink: #9fdccf;

  margin-top: var(--space-5);
  color: var(--ink);
  color-scheme: dark;
}

.shore-line {
  display: block;
  width: 100%;
  height: 48px;
  margin-bottom: -1px;
}

.water {
  position: relative;
  overflow: hidden;
  padding-block: var(--space-4) var(--space-5);
  background:
    radial-gradient(60% 80% at 70% 0%, #1d5a53 0%, rgb(29 90 83 / 0) 70%),
    linear-gradient(180deg, #0e3330 0%, #0a2624 100%);
}

.crossing {
  position: absolute;
  right: 4%;
  top: 8%;
  width: min(46vw, 640px);
  height: auto;
  opacity: 0.9;
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .koi {
    animation: footer-koi 14s ease-in-out infinite alternate;
  }
}

@keyframes footer-koi {
  from {
    transform: translate(470px, 58px) rotate(-8deg);
  }

  to {
    transform: translate(380px, 66px) rotate(-14deg);
  }
}

.inner {
  position: relative;
  display: grid;
  gap: var(--space-2);
}

.inner > p {
  max-width: 46em;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.word {
  font-family: 'Recursive Pond', 'Recursive Fallback', system-ui, sans-serif;
  font-weight: 700;
  font-size: 1.6rem;
  font-variation-settings: 'CASL' 1;
}

.closing {
  font-size: var(--step-2);
  line-height: 1.25;
  max-width: 22em;
  font-variation-settings: 'CASL' 1;
  font-weight: 600;
}

.note {
  max-width: 46em;
  color: var(--ink-2);
  font-size: var(--step--1);
  line-height: 1.6;
  padding-left: 0.9rem;
  border-left: 2px solid #ff9a80;
  scroll-margin-top: 5rem;
}

.links {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0 1.4rem;
  margin: 0;
  padding: 0;
}

/* At least 44 px of touch height on every link. */
.links a {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  color: var(--teal-ink);
}

.built {
  font-size: var(--step--1);
  color: var(--ink-3);
}
</style>
