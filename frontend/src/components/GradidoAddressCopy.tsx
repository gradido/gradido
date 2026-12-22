// AI-GENERATED — not an architecture reference
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppToast } from '@/composables/useToast'
import { gradidoAddress } from '@/utils/gradidoAddress'
import IBiCopy from '~icons/bi/copy'
import classes from './GradidoAddressCopy.module.scss'

/**
 * The Gradido address of one member: a link to the page behind it, and a copy button behind
 * the address (Bernd, 22.12.2026: "with one click straight to the page, and a copy icon behind
 * it").
 *
 * Two shapes out of one call (see utils/gradidoAddress): shown without a scheme, linked and
 * copied with one -- without it many phone cameras and chat clients do not offer to open the
 * address at all. Everything the eye sees, the link opens and the clipboard gets comes from the
 * same place, so a printed address and a shown one cannot drift apart.
 *
 * The link opens a new tab: the address stands in windows and pages the member is in the middle
 * of (a conversation, the menu), and they stay where they are.
 *
 * `linked: false` is for the page behind the address itself (the public profile): a link to the
 * page one is on leads nowhere, so there the whole address is the copy button, as before.
 */
export const GradidoAddressCopy = defineComponent({
  name: 'GradidoAddressCopy',
  props: {
    alias: { type: String, required: true },
    linked: { type: Boolean, default: true },
  },
  setup(props) {
    const { t } = useI18n()
    const toast = useAppToast()

    const address = computed(() => gradidoAddress(props.alias))
    // What follows the community: `/u/name`, cut from the shown line so the two parts cannot
    // come to say something else than the whole.
    const path = computed(() => address.value.display.slice(address.value.host.length))

    /**
     * Say "copied" only once it is copied.
     *
     * Two ways to fail, and only one of them is a rejected promise: where the page is not served
     * over TLS, and in a few of the browsers built into other apps, `navigator.clipboard` is not
     * there at all -- then the call throws on the spot and a `.catch` on the promise never runs.
     * Both are caught here, because a QR code on paper is opened by whatever browser the phone
     * happens to launch, and this control is the whole instruction on the public profile page:
     * copy the address, paste it into your own account. Claiming success without it would leave
     * the visitor pasting nothing.
     *
     * The address stays readable on screen either way, so the message can ask for the one thing
     * that always works.
     */
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(address.value.link)
        toast.toastSuccess(t('gradidoid-copied-to-clipboard'))
      } catch {
        toast.toastError(t('gradidoid-not-copied'))
      }
    }

    /* Two parts, so that a place too narrow for the whole address breaks it before the
       namespace and nowhere else: the community on one line, `/u/name` on the next. No
       whitespace between the parts -- it would show as a space inside the address. */
    const host = () => (
      <span class='address-part' data-test='gradido-address-host'>
        {address.value.host}
      </span>
    )

    return () =>
      props.linked ? (
        /* Two links to the same page, one per part, and the copy button inside the second part's
           group: a flex row keeps it beside `/u/name` however that line wraps. The community's
           link is for the mouse only; keyboard and screen reader get one link, named with the
           whole address. */
        <span class={['gradido-address', classes['gradido-address']]} data-test='gradido-address'>
          <a
            class='address-host-link'
            href={address.value.link}
            target='_blank'
            rel='noopener'
            tabindex={-1}
            aria-hidden='true'
          >
            {host()}
          </a>
          <span class='address-rest'>
            <a
              class='address-link'
              href={address.value.link}
              target='_blank'
              rel='noopener'
              aria-label={address.value.display}
              data-test='gradido-address-link'
            >
              <span data-test='gradido-address-path'>{path.value}</span>
            </a>
            <button
              type='button'
              class='address-copy'
              title={t('copy-to-clipboard')}
              aria-label={t('copy-to-clipboard')}
              data-test='gradido-address-copy'
              onClick={copy}
            >
              <IBiCopy aria-hidden='true' />
            </button>
          </span>
        </span>
      ) : (
        <button
          type='button'
          class={['copy-clipboard-button', classes['copy-clipboard-button']]}
          title={t('copy-to-clipboard')}
          data-test='gradido-address-copy'
          onClick={copy}
        >
          {host()}
          <span class='address-part' data-test='gradido-address-path'>
            {path.value} <IBiCopy />
          </span>
        </button>
      )
  },
})
