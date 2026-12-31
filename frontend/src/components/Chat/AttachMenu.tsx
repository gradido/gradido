// AI-GENERATED — not an architecture reference
import { defineComponent, nextTick, onBeforeUnmount, ref, useId, withKeys } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChatFileHint } from '@/components/Chat/ChatFileHint'
import { isComputer } from '@/utils/isComputer'
import IMdiCamera from '~icons/mdi/camera'
import IMdiFileDocument from '~icons/mdi/file-document'
import IMdiImage from '~icons/mdi/image'
import IMdiPaperclip from '~icons/mdi/paperclip'
import classes from './AttachMenu.module.scss'

/** A class by its name and in the module's spelling: the specs read the name. */
const cls = (...names: string[]) => names.flatMap((name) => [name, classes[name]])

/** What a parent reaches through a `ref`. */
export type AttachMenuHandle = {
  close: (options?: { focusClip?: boolean }) => void
  /** the keyboard onto the paperclip */
  focus: () => void
}

/**
 * The paperclip (E-042, E-044 F1) and the small menu above it: "Bild — Foto oder Bildschirmfoto",
 * "Datei — über SwissTransfer, bis 50 GB", and on a phone or a tablet "Foto aufnehmen — mit der
 * Kamera" first (E-047). Beside the field of the chat, and of every form that takes a picture or a
 * file (MessageAttachments). A sign without a word: the paperclip is the learnt exception to E-033;
 * the words are in the menu.
 *
 * `open`: the menu opens. `picture`: the change of a file field, for `usePictureOpening`. `file`:
 * the hint to SwissTransfer was opened, whose last step (`lastStep`) says where the link goes.
 *
 * The menu closes when an entry is chosen, on Esc and on a press anywhere else; the focus goes into
 * it when it opens and back to the paperclip when it closes by a choice or by Esc. A press elsewhere
 * leaves the focus where the press put it.
 */
export const AttachMenu = defineComponent({
  name: 'AttachMenu',
  props: {
    lastStep: { type: String, required: true },
    disabled: { type: Boolean, default: false },
  },
  emits: ['open', 'picture', 'file'],
  setup(props, { emit, expose }) {
    const { t } = useI18n()

    const id = useId()
    const menuId = `${id}-attach-menu`
    const pickerId = `${id}-picker`
    const cameraId = `${id}-camera`
    const attachArea = ref<HTMLElement | null>(null)
    const clip = ref<HTMLButtonElement | null>(null)
    const picker = ref<HTMLInputElement | null>(null)
    const camera = ref<HTMLInputElement | null>(null)
    const menuOpen = ref(false)
    /** The hint behind "Datei": how a file goes through SwissTransfer (E-042). */
    const fileHintOpen = ref(false)

    /**
     * Whether "Foto aufnehmen" is in the menu: not on a computer (isComputer), where `capture` does
     * nothing. Asked when the menu opens and kept after it closes -- the camera's field has to stay in
     * the page while the camera app is open, as "Bild"'s does while the picker is.
     */
    const offersCamera = ref(false)

    const focus = () => clip.value?.focus({ preventScroll: true })

    const closeMenuOnPressElsewhere = (event: Event) => {
      if (!attachArea.value?.contains(event.target as Node | null)) {
        close()
      }
    }

    const openMenu = async () => {
      emit('open')
      offersCamera.value = !isComputer()
      menuOpen.value = true
      document.addEventListener('pointerdown', closeMenuOnPressElsewhere, true)
      await nextTick()
      // Into the first entry: the camera where there is one.
      ;(offersCamera.value ? camera : picker).value?.focus({ preventScroll: true })
    }

    const close = ({ focusClip = false } = {}) => {
      if (!menuOpen.value) {
        return
      }
      menuOpen.value = false
      document.removeEventListener('pointerdown', closeMenuOnPressElsewhere, true)
      if (focusClip) {
        focus()
      }
    }
    onBeforeUnmount(() =>
      document.removeEventListener('pointerdown', closeMenuOnPressElsewhere, true),
    )

    expose({ close, focus })

    const toggleMenu = () => (menuOpen.value ? close({ focusClip: true }) : openMenu())

    /**
     * ⛔ Esc closes the menu and nothing more: stopped here, it does not reach the contact window,
     * whose dialog closes on an Esc from anywhere inside it. With the menu shut, Esc goes on as always.
     */
    const closeMenuByKey = (event: KeyboardEvent) => {
      if (!menuOpen.value) {
        return
      }
      event.stopPropagation()
      event.preventDefault()
      close({ focusClip: true })
    }

    /**
     * Tab past the last entry, or anywhere out of the menu: it closes behind the focus.
     *
     * ⛔ Only a focus that lands on something else is leaving. A press on a part that takes no focus
     * -- the label of "Bild", the space between the entries -- hands the focus to the nearest ancestor
     * that does, the contact window. Measured in Chrome (P7c): closed on that, the menu hid the label
     * under the pointer before the button came up, and the picker never opened. A press outside closes
     * the menu by itself (`closeMenuOnPressElsewhere`).
     */
    const closeMenuWhenFocusLeaves = (event: FocusEvent) => {
      const to = event.relatedTarget as Node | null
      if (
        !menuOpen.value ||
        !to ||
        to.contains(attachArea.value) ||
        attachArea.value?.contains(to)
      ) {
        return
      }
      close()
    }

    /**
     * "Bild" was chosen -- with the label or a key on the field; either way the field hears the click
     * that opens the device's picker. The menu closes a moment later, in a task of its own: the picker
     * opens after the click, and the field stays in a menu that is still shown until then.
     */
    const closeMenuOnceChosen = () => {
      setTimeout(() => close({ focusClip: true }))
    }

    const chooseFile = () => {
      // The focus goes to the paperclip first: the hint's dialog hands it back, when it closes, to
      // whatever had it when it opened -- and the entry that had it is hidden by then.
      close({ focusClip: true })
      fileHintOpen.value = true
      emit('file')
    }

    const onAttachAreaKeydown = withKeys(closeMenuByKey, ['esc'])
    const takePicture = (event: Event) => emit('picture', event)

    return () => (
      <>
        {/* ⚠️ A disclosure, not an ARIA menu, and so no `aria-haspopup`: the picture's entry is a
            file field, and a file field may not take the role of a menu item -- a "menu" that is
            not one would send a screen reader into keys that do nothing. The button says whether
            the entries are shown (`aria-expanded`) and which they are (`aria-controls`); Tab walks
            them, Esc closes them. */}
        <div
          ref={attachArea}
          class={cls('chat-compose-attach-area')}
          onKeydown={onAttachAreaKeydown}
          onFocusout={closeMenuWhenFocusLeaves}
        >
          <button
            ref={clip}
            type='button'
            class={[
              cls('chat-compose-attach'),
              menuOpen.value || fileHintOpen.value ? cls('is-open') : null,
            ]}
            disabled={props.disabled}
            aria-label={t('chatThread.attach')}
            title={t('chatThread.attach')}
            aria-expanded={menuOpen.value ? 'true' : 'false'}
            aria-controls={menuId}
            data-test='chat-compose-attach'
            onClick={toggleMenu}
          >
            <IMdiPaperclip class={cls('chat-compose-attach-icon')} aria-hidden='true' />
          </button>
          {/* ⛔ Always in the page, hidden by a class while closed -- not `v-if`, not `v-show`. The
              picture's file field lives in here, and it has to stay rendered while the device's
              picker is open: the menu closes the moment an entry is chosen, and a field that is
              taken out of the page or set to `display: none` under an open picker may never hear
              which file was chosen. `visibility: hidden` takes the entries out of the tab order and
              out of a screen reader's reach just the same. */}
          <div
            id={menuId}
            class={[cls('chat-compose-menu'), menuOpen.value ? cls('is-open') : null]}
            role='group'
            aria-label={t('chatThread.attach')}
            data-test='chat-compose-menu'
          >
            {/* "Foto aufnehmen" (E-047): the same kind of field with `capture`, which a phone and a
                tablet answer with their camera app -- the back camera first, the app itself can turn
                round. A computer's browser takes no notice of `capture` and would open the same
                dialog as "Bild": there is no such entry there at all (Bernd, 29.09.2026: "Es ist nur
                wichtig, dass im Computer dann keine Kamera-Option zu sehen ist."). */}
            {offersCamera.value ? (
              <>
                <input
                  id={cameraId}
                  ref={camera}
                  type='file'
                  accept='image/*'
                  capture='environment'
                  class={[cls('chat-compose-picker'), 'visually-hidden']}
                  data-test='chat-compose-camera-field'
                  onClick={closeMenuOnceChosen}
                  onChange={takePicture}
                />
                <label
                  for={cameraId}
                  class={cls('chat-compose-menu-item')}
                  data-test='chat-compose-camera'
                >
                  <IMdiCamera class={cls('chat-compose-menu-icon')} aria-hidden='true' />
                  <span class={cls('chat-compose-menu-words')}>
                    <span class={cls('chat-compose-menu-label')}>
                      {t('chatThread.attachCamera')}
                    </span>
                    <span class={cls('chat-compose-menu-hint')}>
                      {t('chatThread.attachCameraHint')}
                    </span>
                  </span>
                </label>
              </>
            ) : null}
            {/* ⛔ A label for a file field that is hidden only from the eye (FOTO-04): a field set to
                `display: none` and opened with `input.click()` did nothing at all in an embedded
                frame. The label opens the field without a line of script; the field stays in the tab
                order, and the label beside it shows its focus. No `capture` on this one: here the
                picker offers the photos and the files. */}
            <input
              id={pickerId}
              ref={picker}
              type='file'
              accept='image/*'
              class={[cls('chat-compose-picker'), 'visually-hidden']}
              data-test='chat-compose-picker'
              onClick={closeMenuOnceChosen}
              onChange={takePicture}
            />
            <label
              for={pickerId}
              class={cls('chat-compose-menu-item')}
              data-test='chat-compose-picture'
            >
              <IMdiImage class={cls('chat-compose-menu-icon')} aria-hidden='true' />
              <span class={cls('chat-compose-menu-words')}>
                <span class={cls('chat-compose-menu-label')}>{t('chatThread.attachImage')}</span>
                <span class={cls('chat-compose-menu-hint')}>{t('chatThread.attachImageHint')}</span>
              </span>
            </label>
            <button
              type='button'
              class={cls('chat-compose-menu-item')}
              data-test='chat-compose-file'
              onClick={chooseFile}
            >
              <IMdiFileDocument class={cls('chat-compose-menu-icon')} aria-hidden='true' />
              <span class={cls('chat-compose-menu-words')}>
                <span class={cls('chat-compose-menu-label')}>{t('chatThread.attachFile')}</span>
                <span class={cls('chat-compose-menu-hint')}>{t('chatThread.attachFileHint')}</span>
              </span>
            </button>
          </div>
        </div>
        <ChatFileHint v-model={fileHintOpen.value} lastStep={props.lastStep} />
      </>
    )
  },
})
