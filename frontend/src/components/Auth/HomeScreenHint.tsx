// AI-GENERATED — not an architecture reference
import { BContainer } from 'bootstrap-vue-next'
import { computed, defineComponent, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  closeHomeScreenHint,
  homeScreenHintClosed,
  homeScreenHintWanted,
  inAppBrowser,
} from '@/utils/homeScreenHint'
import { install, installOffered, watchInstallOffer } from '@/utils/installOffer'
import IBiBoxArrowUp from '~icons/bi/box-arrow-up'
import IBiPlusSquare from '~icons/bi/plus-square'

/**
 * The way the wallet comes onto a device as an app: on an iPhone or iPad the steps through
 * Safari's share menu (utils/homeScreenHint.js); where the browser offers to install it (Chrome
 * and Edge on Android and on the desk, utils/installOffer.js), a button for that offer; in the
 * browser another app brings for its links (Instagram, Facebook), where neither works, the way to
 * the real browser. Where none applies -- another browser, or the app itself -- nothing is drawn.
 */
const useHomeScreenWay = () => {
  // decided as the page is drawn: nothing on it changes the device or how the tab was opened
  const iPhone = homeScreenHintWanted()
  const inApp = inAppBrowser()
  // the browser's offer may come after the page is drawn, and goes with its one dialog
  const offered = ref(installOffered())
  onBeforeUnmount(watchInstallOffer(() => (offered.value = installOffered())))
  return { iPhone, inApp, possible: computed(() => iPhone || inApp || offered.value) }
}

/**
 * Closed once, the hint stays closed on this device, on the sign-in page and on the overview
 * alike: the app is installed on a device, not for a member, and a member who said no on the desk
 * may still want it on the phone. Every account signed in on this browser shares the answer.
 */
const useClosing = () => {
  const shown = ref(!homeScreenHintClosed())
  const close = () => {
    closeHomeScreenHint()
    shown.value = false
  }
  return { shown, close }
}

/**
 * The steps, the button or the way to the real browser, under the title the place draws itself, in
 * the measure of that place: under the sign-in form as it was first drawn; on the overview in the
 * type and with the gold button of the tiles beside it; in the settings in the type of the page,
 * with its gold button.
 */
const homeScreenWay = (
  t: (key: string) => string,
  iPhone: boolean,
  inApp: boolean,
  place: 'sign-in' | 'tile' | 'setting',
) => {
  if (inApp) {
    // Safari on an iPhone or iPad; elsewhere the member's own browser, which on Android is mostly
    // Chrome
    // two literal calls: the i18n lint counts only those
    const words = iPhone ? t('homeScreen.openInSafari') : t('homeScreen.openInBrowser')
    return place === 'tile' ? <div class='mt-3 small'>{words}</div> : <p class='mb-0'>{words}</p>
  }
  // the icons are those Safari shows, as near as the wallet's set has them
  const step = (Picture: typeof IBiBoxArrowUp, words: string) => (
    <li class='d-flex align-items-start gap-2 mb-2'>
      <Picture width='1.5em' height='1.5em' class='flex-shrink-0' aria-hidden='true' />
      <span>{words}</span>
    </li>
  )
  if (iPhone) {
    const steps = (
      <>
        <p class={place === 'tile' ? 'mb-2' : 'mb-3'}>{t('homeScreen.intro')}</p>
        <ol class='list-unstyled mb-2'>
          {step(IBiBoxArrowUp, t('homeScreen.share'))}
          {step(IBiPlusSquare, t('homeScreen.add'))}
        </ol>
        <p class='mb-0'>{t('homeScreen.after')}</p>
      </>
    )
    return place === 'tile' ? <div class='mt-3 small'>{steps}</div> : steps
  }
  if (place === 'sign-in') {
    return (
      <>
        <p class='mb-3'>{t('homeScreen.installIntro')}</p>
        <button type='button' class='btn btn-outline-gradido' onClick={install}>
          {t('homeScreen.install')}
        </button>
      </>
    )
  }
  const button = (
    <button type='button' class='btn btn-gradido' onClick={install}>
      {t('homeScreen.install')}
    </button>
  )
  return place === 'tile' ? (
    <>
      <div class='my-3 small'>{t('homeScreen.installIntro')}</div>
      <div class='text-lg-end'>{button}</div>
    </>
  ) : (
    <>
      <p class='mb-3'>{t('homeScreen.installIntro')}</p>
      {button}
    </>
  )
}

/**
 * Under the sign-in form. The Mithril wallet draws the same, class for class (frontend-mithril:
 * components/layout/auth/HomeScreenHint.ts); tests/login.spec.ts holds both to one picture.
 */
export const HomeScreenHint = defineComponent({
  name: 'HomeScreenHint',
  setup() {
    const { t } = useI18n()
    const { iPhone, inApp, possible } = useHomeScreenWay()
    const { shown, close } = useClosing()

    return () =>
      shown.value && possible.value ? (
        <aside
          class='position-relative border rounded-3 p-3 pe-5 mt-4'
          data-test='home-screen-hint'
          aria-label={t('homeScreen.title')}
        >
          <button
            type='button'
            class='btn-close position-absolute top-0 end-0 m-3'
            aria-label={t('homeScreen.close')}
            onClick={close}
          />
          <p class='fw-bold mb-1'>{t('homeScreen.title')}</p>
          {homeScreenWay(t, iPhone, inApp, 'sign-in')}
        </aside>
      ) : null
  },
})

/**
 * The same hint as a tile of the overview, for whoever stays signed in and hardly sees the
 * sign-in page any more (Bernd, 05.12.2026). It wears the frame of the other tiles, and stands
 * last among them: the browser's offer may come after the tiles are painted, and below them it
 * moves nothing.
 */
export const HomeScreenTile = defineComponent({
  name: 'HomeScreenTile',
  setup() {
    const { t } = useI18n()
    const { iPhone, inApp, possible } = useHomeScreenWay()
    const { shown, close } = useClosing()

    return () =>
      shown.value && possible.value ? (
        <aside class='mb-3 py-3' data-test='home-screen-tile' aria-label={t('homeScreen.title')}>
          {/* p-4 as the tiles beside it, so its button ends where theirs do; only the title
              keeps clear of the close button */}
          <BContainer class='position-relative bg-white app-box-shadow gradido-border-radius p-4 mt--3'>
            <button
              type='button'
              class='btn-close position-absolute top-0 end-0 m-3'
              aria-label={t('homeScreen.close')}
              onClick={close}
            />
            <div class='h3 pe-4'>{t('homeScreen.title')}</div>
            {homeScreenWay(t, iPhone, inApp, 'tile')}
          </BContainer>
        </aside>
      ) : null
  },
})

/**
 * The way in the settings, where it can always be found again, closed hint or not: under a line
 * of its own on the appearance page, without a close button, wherever the device can take it.
 */
export const HomeScreenSetting = defineComponent({
  name: 'HomeScreenSetting',
  setup() {
    const { t } = useI18n()
    const { iPhone, inApp, possible } = useHomeScreenWay()

    return () =>
      possible.value ? (
        <div data-test='settings-home-screen'>
          <hr />
          <div class='mt-3 mb-2'>{t('homeScreen.title')}</div>
          {homeScreenWay(t, iPhone, inApp, 'setting')}
        </div>
      ) : null
  },
})
