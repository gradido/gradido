// AI-GENERATED — not an architecture reference
import { defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  closeHomeScreenHint,
  homeScreenHintClosed,
  homeScreenHintWanted,
} from '@/utils/homeScreenHint'
import IBiBoxArrowUp from '~icons/bi/box-arrow-up'
import IBiPlusSquare from '~icons/bi/plus-square'

/**
 * How the wallet goes onto the home screen of an iPhone or iPad, under the sign-in form of a
 * tab (utils/homeScreenHint.js). The Mithril wallet draws the same, class for class
 * (frontend-mithril: components/layout/auth/HomeScreenHint.ts); tests/login.spec.ts holds
 * both to one picture.
 */
export const HomeScreenHint = defineComponent({
  name: 'HomeScreenHint',
  setup() {
    const { t } = useI18n()
    // decided as the page is drawn: nothing on it changes the device or how the tab was opened
    const shown = ref(homeScreenHintWanted() && !homeScreenHintClosed())
    const close = () => {
      closeHomeScreenHint()
      shown.value = false
    }

    // the icons are those Safari shows, as near as the wallet's set has them
    const step = (Picture: typeof IBiBoxArrowUp, words: string) => (
      <li class='d-flex align-items-start gap-2 mb-2'>
        <Picture width='1.5em' height='1.5em' class='flex-shrink-0' aria-hidden='true' />
        <span>{words}</span>
      </li>
    )

    return () =>
      shown.value ? (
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
          <p class='mb-3'>{t('homeScreen.intro')}</p>
          <ol class='list-unstyled mb-2'>
            {step(IBiBoxArrowUp, t('homeScreen.share'))}
            {step(IBiPlusSquare, t('homeScreen.add'))}
          </ol>
          <p class='mb-0'>{t('homeScreen.after')}</p>
        </aside>
      ) : null
  },
})
