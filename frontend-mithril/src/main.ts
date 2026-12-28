// ⛔ First: nothing that reads localStorage may load before it.
import { BASE_PATH } from '@/browser/basePath'
import './browser/requireStorage'
// The global styles, in the old wallet's order (../frontend/src/main.js): copies of its own, held
// to its picture by the specs (tests/fixtures/picture.ts).
import '@/styles/gradido.scss'
import '@/styles/open-sans.css'
import { catchInstallOffer, watchInstallOffer } from '@frontend/utils/installOffer'
import m from 'mithril'
import { AppOutdatedBar } from '@/components/layout/AppOutdatedBar'
import { PasswordConfirmation } from '@/components/layout/PasswordConfirmation'
import { Toasts } from '@/components/ui/Toasts'
import { reloadOnStaleChunk, watchForNewVersion } from './browser/newVersion'
import { session } from './data/Session'
import { setLocale } from './i18n'
import { routes } from './routes'
// follows the theme from here on, whether or not a page asks for it
import './store/Theme'

const root = document.getElementById('app')
if (!root) {
  throw new Error('index.html has no #app')
}
// before a language is fetched: a deploy takes the old files away
reloadOnStaleChunk()
watchForNewVersion()
// the browser's offer to install the wallet comes once, often before the sign-in page is drawn
catchInstallOffer()
watchInstallOffer(m.redraw)
// The language chosen on this device, else the browser's. Drawn only once its texts are here:
// nothing is shown in another language first.
// TODO: show at least a placeholder
setLocale(session.state.language ?? navigator.language).then(() => {
  m.mount(document.body.appendChild(document.createElement('div')), Toasts)
  m.mount(document.body.appendChild(document.createElement('div')), PasswordConfirmation)
  // above the pages, which own #app
  m.mount(document.body.insertBefore(document.createElement('div'), root), AppOutdatedBar)
  m.route.prefix = BASE_PATH
  m.route(root, '/', routes)
})
