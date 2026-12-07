<script setup lang="ts">
import RichText from './RichText.vue'
import { site } from '@/content/site'
import { useI18n } from '@/i18n'

const { t } = useI18n()
</script>

<template>
  <section id="status" class="section status" aria-labelledby="status-title">
    <div class="wrap">
      <div class="section-head">
        <h2 id="status-title">{{ t.status.title }}</h2>
        <RichText :text="t.status.lede" />
      </div>
      <!-- Two columns of about the same height: what was tried and what is built; what is not yet, and what it will not be. -->
      <div class="cols">
        <div class="stack">
          <div class="tried">
            <h3>{{ t.status.triedTitle }}</h3>
            <!-- Three short parts, each with its own small label: what ran, what has not been seen, the rule about Enter. -->
            <dl class="tried-parts">
              <div v-for="part in t.status.tried" :key="part.label" class="part">
                <dt>{{ part.label }}</dt>
                <RichText tag="dd" :text="part.text" />
              </div>
            </dl>
          </div>
          <div class="col built">
            <h3>{{ t.status.builtTitle }}</h3>
            <ul>
              <li v-for="item in t.status.built" :key="item"><RichText tag="span" :text="item" /></li>
            </ul>
          </div>
        </div>
        <div class="stack">
          <div class="col not-yet">
            <h3>{{ t.status.notYetTitle }}</h3>
            <ul>
              <li v-for="item in t.status.notYet" :key="item"><RichText tag="span" :text="item" /></li>
            </ul>
          </div>
          <div class="col never">
            <h3>{{ t.status.notTitle }}</h3>
            <ul>
              <li v-for="item in t.status.not" :key="item"><RichText tag="span" :text="item" /></li>
            </ul>
            <p class="more"><a :href="site.roadmap">{{ t.status.roadmap }}</a></p>
          </div>
        </div>
      </div>
      <!-- The page's one footnote: what the stand-ins are (the hero's caption points here). -->
      <p id="stand-ins" class="stand-ins"><span class="mark" aria-hidden="true">*</span>{{ t.footer.standIns }}</p>
    </div>
  </section>
</template>

<style scoped>
.stand-ins {
  display: flex;
  gap: 0.6rem;
  max-width: 52rem;
  margin-top: var(--space-4);
  padding-top: var(--space-2);
  border-top: 1px solid var(--line);
  font-size: var(--step--1);
  color: var(--ink-2);
}

.stand-ins .mark {
  color: var(--koi);
  font-weight: 700;
}

.tried {
  display: grid;
  gap: 0.8rem;
  padding: var(--space-3);
  border: 1px solid var(--line);
  border-left: 4px solid var(--teal);
  border-radius: var(--radius);
  background: var(--surface);
}

.tried h3 {
  font-size: var(--step-1);
}

.tried-parts {
  display: grid;
  gap: 1rem;
  margin: 0;
}

.part {
  display: grid;
  gap: 0.2rem;
}

.part + .part {
  padding-top: 1rem;
  border-top: 1px solid var(--line);
}

.part dt {
  font-size: var(--step--1);
  font-weight: 650;
  letter-spacing: 0.02em;
  color: var(--teal-ink);
}

.part dd {
  margin: 0;
  line-height: 1.6;
  max-width: 40em;
  text-wrap: pretty;
}

.cols {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: var(--space-4);
}

.stack {
  display: grid;
  gap: var(--space-3);
  align-content: start;
}

.col h3 {
  font-size: var(--step-1);
  padding-bottom: 0.8rem;
  margin-bottom: 1rem;
  border-bottom: 2px solid var(--ink);
}

.not-yet h3 {
  border-bottom-color: var(--koi);
}

.never h3 {
  border-bottom-color: var(--line-2);
}

ul {
  list-style: none;
  display: grid;
  gap: 0.85rem;
}

li {
  position: relative;
  padding-left: 1.4rem;
  color: var(--ink-2);
  line-height: 1.5;
}

/* Lily pads for bullets: a round leaf with its notch; an open ring for what is not yet built. */
li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.42em;
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 50%;
  background: conic-gradient(from 10deg, transparent 0 34deg, var(--pad, #4f7d3a) 34deg 360deg);
}

.not-yet li::before {
  width: 0.62rem;
  height: 0.62rem;
  top: 0.5em;
  background: transparent;
  border: 1.5px solid var(--koi);
}

.never li::before {
  border-radius: 1px;
  width: 0.55rem;
  height: 2px;
  top: 0.75em;
  background: var(--ink-3);
}

.more {
  margin-top: 1.2rem;
}

@media (max-width: 1099px) {
  .cols,
  .stack {
    grid-template-columns: 1fr;
    gap: var(--space-3);
  }
}
</style>
