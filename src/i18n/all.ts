/** Both languages at once, for tests and scripts (the pages load only their own: see index.ts). */
import { registerMessages, type Locale, type Messages } from './index'
import { en } from './messages/en'
import { zhTW } from './messages/zh-TW'

export const MESSAGES: Record<Locale, Messages> = { en, 'zh-TW': zhTW }
registerMessages('en', en)
registerMessages('zh-TW', zhTW)
