<script setup lang="ts">
/**
 * The two ways to watch the team. The section's picture is one large, readable capture of the
 * real page; the other screens (its light theme, a phone-sized window, the dashboard template,
 * the TUI as real text in a terminal window of normal proportions) are one choice away, in the
 * same place. The choice is a radio group and CSS (:has), so it works without script: this
 * section is never hydrated. Every view is in the HTML; where :has is unknown they all show, one
 * under another. Under the picture, the words for each.
 */
import RichText from './RichText.vue'
import Shore from './Shore.vue'
import TermText from './TermText.vue'
import { capture } from '@/content/captures'
import { site } from '@/content/site'
import { useI18n } from '@/i18n'
import pageDark from '@/assets/screens/page-dark.webp'
import pageDark1440 from '@/assets/screens/page-dark-1440.webp'
import pageDark720 from '@/assets/screens/page-dark-720.webp'
import pageLight from '@/assets/screens/page-light.webp'
import pageLight1440 from '@/assets/screens/page-light-1440.webp'
import pageLight720 from '@/assets/screens/page-light-720.webp'
import pagePhone from '@/assets/screens/page-phone.webp'
import pagePhone390 from '@/assets/screens/page-phone-390.webp'
import pageDashboard from '@/assets/screens/page-dashboard.webp'
import pageDashboard1440 from '@/assets/screens/page-dashboard-1440.webp'
import pageDashboard720 from '@/assets/screens/page-dashboard-720.webp'

const { t } = useI18n()
const set = (small: string, mid: string, large: string) => `${small} 720w, ${mid} 1440w, ${large} 2475w`
const views = ['dark', 'light', 'phone', 'dashboard', 'tui'] as const
</script>

<template>
  <section id="screens" class="section screens" aria-labelledby="screens-title">
    <div class="wrap">
      <!-- The opening: the heading, and beside it the choice of screen. -->
      <div class="opening">
        <div class="section-head">
          <h2 id="screens-title">{{ t.screens.title }}</h2>
          <RichText :text="t.screens.lede" />
        </div>
        <fieldset class="picks rise">
          <legend class="visually-hidden">{{ t.screens.viewsLabel }}</legend>
          <template v-for="(v, i) in views" :key="v">
            <input :id="`view-${v}`" class="pick-input visually-hidden" type="radio" name="screens-view" :value="v" :checked="i === 0" />
            <label :for="`view-${v}`" class="pick" :class="`pick-${v}`">{{ t.screens.views[v] }}</label>
          </template>
        </fieldset>
      </div>

      <!-- The screen stands in a stretch of water that crosses the page, with its banks. -->
      <div class="viewer">
        <div class="band" aria-hidden="true">
          <Shore />
          <Shore flip />
        </div>

        <!-- The page, dark: the section's picture. On a phone the phone-sized capture stands in for it. -->
        <figure class="view view-dark">
          <div class="browser">
            <div class="chrome" aria-hidden="true">
              <span class="dots"><i /><i /><i /></span>
              <span class="address">{{ t.screens.address }}</span>
            </div>
            <img
              :src="pageDark1440"
              :srcset="set(pageDark720, pageDark1440, pageDark)"
              sizes="(min-width: 1720px) 1580px, 94vw"
              width="2475"
              height="1575"
              :alt="t.screens.shotAlt.dark"
              loading="lazy"
              decoding="async"
            />
          </div>
          <figcaption class="stand-in">{{ t.screens.standIn }}</figcaption>
        </figure>

        <figure class="view view-light">
          <div class="browser">
            <div class="chrome" aria-hidden="true">
              <span class="dots"><i /><i /><i /></span>
              <span class="address">{{ t.screens.address }}</span>
            </div>
            <img
              :src="pageLight1440"
              :srcset="set(pageLight720, pageLight1440, pageLight)"
              sizes="(min-width: 1720px) 1580px, 94vw"
              width="2475"
              height="1575"
              :alt="t.screens.shotAlt.light"
              loading="lazy"
              decoding="async"
            />
          </div>
          <figcaption class="stand-in">{{ t.screens.standIn }}</figcaption>
        </figure>

        <figure class="view view-phone">
          <img :src="pagePhone390" :srcset="`${pagePhone390} 390w, ${pagePhone} 780w`" sizes="(min-width: 701px) 390px, 82vw" width="780" height="1688" :alt="t.screens.shotAlt.phone" loading="lazy" decoding="async" />
          <figcaption class="stand-in">{{ t.screens.standIn }}</figcaption>
        </figure>

        <figure class="view view-dashboard">
          <div class="browser">
            <div class="chrome" aria-hidden="true">
              <span class="dots"><i /><i /><i /></span>
              <span class="address">{{ t.screens.address }}</span>
            </div>
            <img
              :src="pageDashboard1440"
              :srcset="set(pageDashboard720, pageDashboard1440, pageDashboard)"
              sizes="(min-width: 1720px) 1580px, 94vw"
              width="2475"
              height="1575"
              :alt="t.screens.shotAlt.dashboard"
              loading="lazy"
              decoding="async"
            />
          </div>
          <figcaption class="stand-in">{{ t.screens.standIn }}</figcaption>
        </figure>

        <!-- The TUI: a terminal window of normal proportions, its real 100 columns at a reading size. -->
        <figure class="view view-tui">
          <div class="term-window">
            <div class="chrome" aria-hidden="true">
              <span class="dots"><i /><i /><i /></span>
              <span class="address">pondlet tui</span>
            </div>
            <pre class="term tui-frame wide" tabindex="0" role="region" :aria-label="t.screens.tuiLabel"><TermText :text="capture('tuiAnsi')" ansi /></pre>
            <pre class="term tui-frame narrow" tabindex="0" role="region" :aria-label="t.screens.tuiPhoneLabel"><TermText :text="capture('tuiPhone')" ansi /></pre>
          </div>
          <figcaption class="stand-in">{{ t.screens.standIn }}</figcaption>
        </figure>
      </div>

      <!-- The words for the two views and for layouts and mods, under the picture. -->
      <div class="parts rise">
        <div class="part">
          <h3><code>{{ t.screens.pageTitle }}</code></h3>
          <RichText :text="t.screens.pageText" />
          <p class="caption">{{ t.screens.pageCaption }}</p>
          <p class="note">{{ t.screens.pageNote }}</p>
          <p class="more"><a :href="site.docs.page">docs/page.md</a></p>
        </div>
        <div class="part">
          <h3><code>{{ t.screens.tuiTitle }}</code></h3>
          <RichText :text="t.screens.tuiText" />
          <RichText class="caption" :text="t.screens.tuiCaption" />
          <p class="note">{{ t.screens.tuiNote }}</p>
          <p class="more"><a :href="site.docs.tui">docs/tui.md</a></p>
        </div>
        <div class="part">
          <h3>{{ t.screens.layoutsTitle }}</h3>
          <RichText :text="t.screens.layoutsText" />
          <ul class="mods">
            <li v-for="mod in t.screens.mods" :key="mod.id">
              <code>{{ mod.id }}</code>
              <RichText tag="span" :text="mod.text" />
            </li>
          </ul>
          <ul class="links">
            <li><a :href="site.docs.layouts">docs/layouts.md</a></li>
            <li><a :href="site.docs.mods">docs/mods.md</a></li>
            <li><a :href="site.examples.mods">examples/mods</a></li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The choice of screen: pills, the chosen one filled. The radios are the real controls (arrow keys move between them). */
.picks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0 0 var(--space-3);
  padding: 0;
  border: 0;
}

/* From 1100 px the choice stands beside the heading, a column of five, level with the lede. */
@media (min-width: 1100px) {
  .opening {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
  }

  .opening .section-head,
  .picks {
    margin: 0;
  }

  .picks {
    flex-direction: column;
    align-items: stretch;
    min-width: 16rem;
  }
}

/*
 * The water: from a little above the screen's middle to below its caption, from edge to edge of
 * the page, with a bank and its stones at each end. The screen stands in it.
 */
/* The section follows the water's far bank: the heading sits about 7rem under the waterline. */
.screens {
  overflow-x: clip;
  padding-top: var(--space-2);
}

.viewer {
  position: relative;
  isolation: isolate;
  padding-bottom: calc(max(64px, 6.25vw) - 1rem);
}

.band {
  position: absolute;
  z-index: -1;
  inset: 32% calc(50% - 50vw) 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background:
    radial-gradient(40% 70% at 75% 60%, rgb(74 148 136 / 0.35), rgb(74 148 136 / 0) 70%),
    linear-gradient(180deg, #0f3a36, #0b2c29);
}

.viewer .stand-in {
  position: relative;
  color: #c9dcd5;
}

.pick {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0.4rem 1rem;
  border: 1px solid var(--line-2);
  border-radius: 999px;
  font-size: var(--step--1);
  color: var(--ink-2);
  cursor: pointer;
}

.pick:hover {
  color: var(--ink);
  border-color: var(--ink-3);
}

.pick-input:checked + .pick {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--bg);
}

.pick-input:focus-visible + .pick {
  outline: 2px solid var(--teal);
  outline-offset: 2px;
}

.view {
  margin: 0 0 var(--space-3);
}

/* One view at a time where :has is known; otherwise all of them, one under another. */
@supports selector(:has(*)) {
  .view {
    display: none;
  }

  .screens:has(#view-dark:checked) .view-dark,
  .screens:has(#view-light:checked) .view-light,
  .screens:has(#view-phone:checked) .view-phone,
  .screens:has(#view-dashboard:checked) .view-dashboard,
  .screens:has(#view-tui:checked) .view-tui {
    display: block;
  }

  @media (max-width: 700px) {
    .screens:has(#view-dark:checked) .view-dark {
      display: none;
    }

    .screens:has(#view-dark:checked) .view-phone {
      display: block;
    }
  }
}

/* A plain browser frame: three dots and the address, nothing that pretends to be a real browser. */
.browser,
.term-window {
  margin: 0 auto;
  max-width: 80rem;
  border-radius: var(--screen-radius);
  overflow: hidden;
  background: #1a2423;
  box-shadow: var(--screen-shadow), 0 0 0 1px var(--screen-edge);
}

.chrome {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.55rem 0.9rem;
  background: #24302e;
  color: #b9cbc5;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1;
  font-size: 0.78rem;
}

.dots {
  display: inline-flex;
  gap: 0.4rem;
}

.dots i {
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
  background: #4a5a57;
}

.address {
  flex: 1;
  max-width: 28rem;
  padding: 0.2rem 0.8rem;
  border-radius: 999px;
  background: #182220;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.browser img {
  display: block;
  width: 100%;
  height: auto;
}

.view-phone img {
  display: block;
  width: min(390px, 82%);
  height: auto;
  margin: 0 auto;
  border-radius: 22px;
  border: 6px solid #1a2423;
  box-shadow: var(--screen-shadow);
}

/* The line under every capture of an agent's terminal: the agents are stand-ins. */
.stand-in {
  display: block;
  max-width: 80rem;
  margin: 0.7rem auto 0;
  font-size: var(--step--1);
  color: var(--ink-2);
}

/*
 * The TUI's window: as wide as 100 columns at a reading size (13 to 14 px), not the text's whole
 * width; centred. The frame is set as a terminal sets it: one font whose every character, bold or
 * not, is the same 0.6 em wide (Recursive Mono; ligatures and contextual forms off), a line height
 * of exactly one cell (1.2 em, so a background colour fills its row with no gap), and every glyph
 * the font lacks in a cell of that same width. Box lines are drawn by the cell (TermText.vue, `.bx`
 * in base.css), so they join whatever the size.
 */
.term-window {
  width: fit-content;
  max-width: 100%;
}

.term-window .tui-frame {
  margin: 0;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.tui-frame {
  --cell: 0.6em;

  padding: 1.1rem 1.3rem;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1, 'CASL' 0;
  font-variant-ligatures: none;
  font-feature-settings: 'liga' 0, 'calt' 0, 'dlig' 0;
  letter-spacing: 0;
  line-height: 1.2;
}

.tui-frame :deep(.cell) {
  width: var(--cell);
}

/* 100 columns at 13.5 px where there is room; never under 11 px (narrower, it scrolls). */
.tui-frame.wide {
  font-size: clamp(0.69rem, calc((100vw - 2 * var(--gutter) - 2.6rem) / 60), 0.85rem);
  overflow-x: auto;
}

/* The phone-sized frame: 46 columns. */
.tui-frame.narrow {
  display: none;
  padding-inline: 0.6rem;
  font-size: clamp(0.69rem, calc((100vw - 2 * var(--gutter) - 1.2rem) / 27.6), 0.95rem);
}

.parts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
  margin-top: var(--space-4);
  color: var(--ink-2);
}

.part {
  display: grid;
  gap: 0.8rem;
  align-content: start;
}

.part h3 {
  font-size: var(--step-0);
  color: var(--ink);
}

.part h3 code {
  font-size: 1em;
  background: none;
  padding: 0;
  color: var(--teal-ink);
}

.part .caption {
  font-size: var(--step--1);
}

.note {
  padding-left: 0.9rem;
  border-left: 2px solid var(--koi);
  font-size: var(--step--1);
}

.mods {
  list-style: none;
  display: grid;
  gap: 0.55rem;
  font-size: var(--step--1);
}

.mods li {
  display: grid;
  grid-template-columns: 6.5rem 1fr;
  gap: 0.6rem;
  align-items: baseline;
}

.mods code {
  justify-self: start;
}

.more,
.links {
  font-size: var(--step--1);
}

.links {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.2rem;
}

@media (max-width: 1099px) {
  .parts {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* On a phone the phone-sized capture is the page's picture, and the TUI its 46-column frame. */
@media (max-width: 700px) {
  .pick-phone,
  #view-phone {
    display: none;
  }

  .tui-frame.wide {
    display: none;
  }

  .tui-frame.narrow {
    display: block;
  }
}
</style>