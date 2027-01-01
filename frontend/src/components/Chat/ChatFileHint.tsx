// AI-GENERATED — not an architecture reference
import { BButton, BModal } from 'bootstrap-vue-next'
import { SWISSTRANSFER_URL } from 'shared/browser'
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { isComputer } from '@/utils/isComputer'
import IMdiCellphone from '~icons/mdi/cellphone'
import IMdiOpenInNew from '~icons/mdi/open-in-new'
import classes from './ChatFileHint.module.scss'

/** A class by its name and in the module's spelling: the specs read the name. */
const c = (name: string) => [name, classes[name]]

/**
 * How a file goes through SwissTransfer (E-042, E-044): Gradido stores no files, SwissTransfer
 * carries them -- three steps, what the service is, and the way there. Behind the paperclip of the
 * chat, and of the forms for contributions and support requests (AttachMenu).
 *
 * Built as the question before a video call is (ContactWindow): no header, the title in the body
 * and therefore a name of its own (`aria-label`); its own footer; `lazy`.
 */
export const ChatFileHint = defineComponent({
  name: 'ChatFileHint',
  props: {
    modelValue: { type: Boolean, default: false },
    /** Where the link goes once it is copied: the last of the three steps. */
    lastStep: { type: String, required: true },
  },
  /**
   * `hidden` once it is gone: whoever opened it takes the focus back. The dialog's own return of
   * the focus is not to be relied on: its trap notes what had the focus only frames after the
   * dialog shows, and on a slow device the dialog itself has it by then -- the focus goes nowhere.
   */
  emits: ['update:modelValue', 'hidden'],
  setup(props, { emit }) {
    const { t } = useI18n()

    /**
     * The tip to SwissTransfer's app, for a phone or a tablet: asked when the hint opens, nothing
     * kept. Where the device cannot be asked (`isComputer` says no), the tip shows -- on a computer
     * it is one sentence too many, never a wrong way.
     */
    const showAppTip = computed(() => props.modelValue && !isComputer())

    const close = () => emit('update:modelValue', false)

    return () => (
      <BModal
        modelValue={props.modelValue}
        lazy
        centered
        no-header
        aria-label={t('chatThread.fileTitle')}
        data-test='chat-compose-file-hint'
        onUpdate:modelValue={(open: boolean) => emit('update:modelValue', open)}
        onHidden={() => emit('hidden')}
      >
        {{
          default: () => (
            <>
              <p class='h5 mb-2' data-test='chat-compose-file-title'>
                {t('chatThread.fileTitle')}
              </p>
              <p class='mb-0'>{t('chatThread.fileIntro')}</p>
              <ol class={c('chat-compose-file-steps')} data-test='chat-compose-file-steps'>
                <li>{t('chatThread.fileStep1')}</li>
                <li>{t('chatThread.fileStep2')}</li>
                <li>{props.lastStep}</li>
              </ol>
              <p class='small text-muted mb-0' data-test='chat-compose-file-about'>
                {t('chatThread.fileAbout')}
              </p>
              {/* On a phone or a tablet the app is the short way: "share" from any app, and in its
                  link mode it asks for no e-mail address (Notiz §4.2). */}
              {showAppTip.value ? (
                <p class={[c('chat-compose-file-tip'), 'small']} data-test='chat-compose-file-tip'>
                  <IMdiCellphone class={c('chat-compose-file-tip-icon')} aria-hidden='true' />
                  <span>{t('chatThread.fileAppTip')}</span>
                </p>
              ) : null}
            </>
          ),
          footer: () => (
            <>
              <BButton variant='secondary' data-test='chat-compose-file-close' onClick={close}>
                {t('form.close')}
              </BButton>
              {/* A link, not a button: SwissTransfer opens in a tab of its own the way a link opens,
                  and a click with a key held or "copy link" work as on any link. The click closes the
                  hint as well and lets the link go on: whoever comes back finds the field for the
                  link. In the gold of the house's buttons -- `btn-md` as BButton gives its own. */}
              <a
                class={['btn btn-md btn-gradido', c('chat-compose-file-open')]}
                href={SWISSTRANSFER_URL}
                target='_blank'
                rel='noopener noreferrer'
                data-test='chat-compose-file-open'
                onClick={close}
              >
                {t('chatThread.fileOpen')}{' '}
                <IMdiOpenInNew class={c('chat-compose-file-open-icon')} aria-hidden='true' />
              </a>
            </>
          ),
        }}
      </BModal>
    )
  },
})
