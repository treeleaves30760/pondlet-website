import { ViteSSG } from 'vite-ssg'
import App from './App.vue'
import { routes } from './routes'
import { loadMessages, type Locale } from './i18n'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/ansi.css'

// A theme chosen in the header outlasts the page (see SiteHeader.vue).
if (typeof document !== 'undefined') {
  try {
    const theme = localStorage.getItem('pondlet-theme')
    if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme
  } catch {
    // Storage may be off.
  }
}

// Hydrate the prerendered page rather than render it again: without `hydration`, vite-ssg mounts
// with createApp, which throws the server's DOM away, lays the page out twice and makes every
// lazy-hydration strategy in HomePage.vue moot (every section's code was fetched and run at load).
//
// Each page's own language only: the router waits for its messages before the page is rendered
// (at build time) or hydrated (in the browser).
export const createApp = ViteSSG(
  App,
  { routes },
  ({ router }) => {
    router.beforeEach(async (to) => {
      await loadMessages(to.name as Locale)
    })
  },
  { hydration: true },
)
