<script setup lang="ts">
/**
 * The two ways to watch the team, each given the room it needs: the page first, as wide as the
 * text, in a plain browser frame (captured at more than twice the pixel density from a running
 * team), then its light theme and a phone-sized window as a pair; then the TUI frame, as wide as
 * the text, as real text. Every capture of an agent's terminal says, right under it, that the
 * agents are stand-ins. This section is never hydrated: everything here is CSS.
 */
import RichText from './RichText.vue'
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
</script>

<template>
  <section id="screens" class="section screens" aria-labelledby="screens-title">
    <div class="wrap">
      <div class="section-head">
        <h2 id="screens-title">{{ t.screens.title }}</h2>
        <RichText :text="t.screens.lede" />
      </div>

      <div class="part-head">
        <h3><code>{{ t.screens.pageTitle }}</code></h3>
        <RichText :text="t.screens.pageText" />
      </div>

      <!-- The lead capture takes the full width of the text, so its terminal reads at about its own size. -->
      <figure class="lead">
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

      <!-- Light and phone as a pair of the same height (column widths follow the two aspect ratios). -->
      <div class="set">
        <figure class="browser small">
          <div class="chrome" aria-hidden="true">
            <span class="dots"><i /><i /><i /></span>
            <span class="address">{{ t.screens.address }}</span>
          </div>
          <img
            :src="pageLight1440"
            :srcset="set(pageLight720, pageLight1440, pageLight)"
            sizes="(min-width: 1100px) 46vw, (min-width: 701px) 72vw, 94vw"
            width="2475"
            height="1575"
            :alt="t.screens.shotAlt.light"
            loading="lazy"
            decoding="async"
          />
        </figure>
        <figure class="phone">
          <img :src="pagePhone390" :srcset="`${pagePhone390} 390w, ${pagePhone} 780w`" sizes="(min-width: 1100px) 15vw, (min-width: 701px) 24vw, 82vw" width="780" height="1688" :alt="t.screens.shotAlt.phone" loading="lazy" decoding="async" />
        </figure>
        <div class="set-words">
          <p class="caption">{{ t.screens.pageCaption }}<a class="fn" href="#stand-ins" :aria-label="t.footer.standInsMark">*</a></p>
          <p class="note">{{ t.screens.pageNote }}</p>
          <p class="more"><a :href="site.docs.page">docs/page.md</a></p>
        </div>
      </div>

      <div class="part-head tui-head">
        <h3><code>{{ t.screens.tuiTitle }}</code></h3>
        <RichText :text="t.screens.tuiText" />
      </div>
      <figure class="frame">
        <pre class="term tui-frame wide" tabindex="0" role="region" :aria-label="t.screens.tuiLabel"><TermText :text="capture('tuiAnsi')" ansi /></pre>
        <pre class="term tui-frame narrow" tabindex="0" role="region" :aria-label="t.screens.tuiPhoneLabel"><TermText :text="capture('tuiPhone')" ansi /></pre>
        <figcaption>
          <span class="stand-in">{{ t.screens.standIn }}</span>
          <RichText tag="span" :text="t.screens.tuiCaption" />
          <span class="note">{{ t.screens.tuiNote }}</span>
          <a :href="site.docs.tui">docs/tui.md</a>
        </figcaption>
      </figure>

      <div class="layouts">
        <figure class="browser small">
          <div class="chrome" aria-hidden="true">
            <span class="dots"><i /><i /><i /></span>
            <span class="address">{{ t.screens.address }}</span>
          </div>
          <img
            :src="pageDashboard1440"
            :srcset="set(pageDashboard720, pageDashboard1440, pageDashboard)"
            sizes="(min-width: 1100px) 50vw, 94vw"
            width="2475"
            height="1575"
            :alt="t.screens.shotAlt.dashboard"
            loading="lazy"
            decoding="async"
          />
        </figure>
        <div class="words">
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
.part-head {
  display: grid;
  grid-template-columns: minmax(10rem, 0.5fr) minmax(0, 1fr);
  gap: var(--space-3);
  align-items: baseline;
  margin-bottom: var(--space-3);
  max-width: 64rem;
}

.part-head h3 {
  font-size: var(--step-2);
}

.part-head h3 code {
  font-size: 1em;
  background: none;
  padding: 0;
  color: var(--teal-ink);
}

.part-head :deep(p) {
  color: var(--ink-2);
  font-size: var(--step-1);
  line-height: 1.5;
}

.tui-head,
.layouts {
  margin-top: var(--space-4);
}

/* A plain browser frame: three dots and the address, nothing that pretends to be a real browser. */
.browser {
  margin: 0;
  border-radius: 12px;
  overflow: hidden;
  background: #1a2423;
  box-shadow: 0 40px 80px -40px rgb(5 20 19 / 0.6), 0 0 0 1px rgb(15 46 44 / 0.18);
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

.lead {
  margin: 0 0 var(--space-3);
  max-width: 70rem;
}

/* The line under every capture of an agent's terminal: the agents are stand-ins. */
.stand-in {
  margin-top: 0.7rem;
  font-size: var(--step--1);
  color: var(--ink-2);
}

.stand-in::before {
  content: '* ';
  color: var(--koi);
  font-weight: 700;
}

/*
 * 2.98 : 1 is the ratio of the two widths at which a 1100 x 700 browser capture with its frame
 * and a 390 x 844 phone capture come out the same height; the words take the rest.
 */
.set {
  display: grid;
  grid-template-columns: minmax(0, 2.98fr) minmax(0, 1fr) minmax(15rem, 2fr);
  gap: var(--space-3);
  align-items: end;
}

.phone {
  margin: 0;
}

.phone img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 22px;
  border: 6px solid #1a2423;
  box-shadow: 0 30px 60px -30px rgb(5 20 19 / 0.6);
}

.set-words {
  display: grid;
  gap: 0.8rem;
  max-width: 30rem;
  font-size: var(--step--1);
  color: var(--ink-2);
}

.set-words .caption {
  font-size: var(--step-0);
  color: var(--ink);
}

.note {
  padding-left: 0.9rem;
  border-left: 2px solid var(--koi);
}

.frame {
  margin: 0;
  display: grid;
  gap: 0.8rem;
  container-type: inline-size;
}

/*
 * The frame is set as a terminal sets it: one font whose every character, bold or not, is the
 * same 0.6 em wide (Recursive Mono, the page's own face; ligatures and contextual forms off), a
 * line height of exactly one cell (1.2 em, Recursive's ascent plus descent, so a background
 * colour fills its row with no gap), and every glyph the font lacks in a cell of that same width.
 * Box lines are drawn by the cell (TermText.vue, `.bx` in base.css), so they join whatever the
 * size. The frame shows a fixed number of columns, scaled to fit its width.
 */
.tui-frame {
  --cell: 0.6em;

  padding: 1.2rem 1.4rem;
  font-family: var(--font-code);
  font-variation-settings: 'MONO' 1, 'CASL' 0;
  font-variant-ligatures: none;
  font-feature-settings: 'liga' 0, 'calt' 0, 'dlig' 0;
  letter-spacing: 0;
  line-height: 1.2;
  box-shadow: 0 40px 80px -40px rgb(5 20 19 / 0.6);
}

.tui-frame :deep(.cell) {
  width: var(--cell);
}

/* 100 columns of 0.6 em fill the frame's width; never under 11 px: narrower than that, it scrolls. */
.tui-frame.wide {
  font-size: max(0.69rem, calc((100cqw - 2.8rem) / 60));
}

/* The phone-sized frame: 46 columns. */
.tui-frame.narrow {
  display: none;
  padding-inline: 0.6rem;
  font-size: clamp(0.69rem, calc((100cqw - 1.2rem) / 27.6), 0.95rem);
}

figcaption {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  font-size: var(--step--1);
  color: var(--ink-3);
}

figcaption .stand-in {
  flex-basis: 100%;
  margin: 0;
}

.lead .stand-in {
  display: block;
}

.layouts {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(16rem, 1fr);
  gap: var(--space-4);
  align-items: center;
}

.words {
  display: grid;
  gap: 1rem;
  color: var(--ink-2);
}

.layouts h3 {
  font-size: var(--step-2);
  color: var(--ink);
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
  .part-head,
  .layouts {
    grid-template-columns: 1fr;
  }

  .set {
    grid-template-columns: minmax(0, 2.98fr) minmax(0, 1fr);
  }

  .set-words {
    grid-column: 1 / -1;
    max-width: none;
  }
}

@media (max-width: 700px) {
  .set {
    grid-template-columns: minmax(0, 1fr);
  }

  /* On a phone the phone-sized capture is the one that can be read: it comes first, large. */
  .phone {
    grid-row: 1;
    justify-self: center;
    width: 82%;
  }

  .tui-frame.wide {
    display: none;
  }

  .tui-frame.narrow {
    display: block;
  }
}
</style>
