// AI-GENERATED — not an architecture reference
import { computed, defineComponent, nextTick, onBeforeUnmount, type PropType, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChatCheck } from '@/components/Chat/ChatCheck'
import IMdiBellOffOutline from '~icons/mdi/bell-off-outline'
import IMdiBellOutline from '~icons/mdi/bell-outline'
import classes from './ChatBell.module.scss'

/** A class in both spellings: the plain name, which the specs read, and the module's. */
const cls = (name: string) => [name, classes[name]]

/**
 * The bell of a contact's and of a group's window, and the choice it opens (Bernd, 23.12.2026):
 * whether new messages count at "Chat" in the menu, and whether mails come -- two boxes of their
 * own, the same in both windows. A box holds at once, there is nothing to save; the window has the
 * state and tells the server (useChatBell).
 *
 * The bell is crossed while the conversation does not count.
 *
 * Two elements side by side, no box around them: the button is one of the marks in the window's
 * row, the choice hangs from that row.
 */
export const ChatBell = defineComponent({
  name: 'ChatBell',
  props: {
    /** The choice's heading and the bell's name: whom or which group it is about. */
    heading: { type: String, required: true },
    /** The words at the second box: a group's announcements, or a person's messages. */
    emailLabel: { type: String, required: true },
    countsInMenu: { type: Boolean, required: true },
    byEmail: { type: Boolean, required: true },
    /** The button and its glyph as the window draws its marks; `crossed` while it does not count. */
    buttonClass: { type: Array as PropType<unknown[]>, required: true },
    crossedClass: { type: Array as PropType<unknown[]>, required: true },
    iconClass: { type: Array as PropType<unknown[]>, required: true },
    /** The `data-test` of the button. */
    buttonTest: { type: String, required: true },
  },
  emits: ['update:countsInMenu', 'update:byEmail'],
  setup(props, { emit }) {
    const { t } = useI18n()
    const bell = ref<HTMLButtonElement | null>(null)
    const choice = ref<HTMLElement | null>(null)
    const open = ref(false)

    const bellName = computed(() =>
      props.countsInMenu ? props.heading : `${props.heading} — ${t('chatBell.uncounted')}`,
    )

    const closeOnPressElsewhere = (event: Event) => {
      const pressed = event.target as Node | null
      if (!bell.value?.contains(pressed) && !choice.value?.contains(pressed)) {
        close()
      }
    }

    /**
     * ⛔ Esc closes the choice and nothing more: caught before it reaches the window, whose dialog
     * closes on an Esc from anywhere inside it (as EmojiPicker does).
     */
    const closeByKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        event.preventDefault()
        close()
        bell.value?.focus({ preventScroll: true })
      }
    }

    const stopListening = () => {
      document.removeEventListener('keydown', closeByKey, true)
      document.removeEventListener('pointerdown', closeOnPressElsewhere, true)
      document.removeEventListener('focusin', closeOnPressElsewhere)
    }
    onBeforeUnmount(stopListening)

    const close = () => {
      open.value = false
      stopListening()
    }

    const toggle = async () => {
      if (open.value) {
        close()
        return
      }
      open.value = true
      document.addEventListener('keydown', closeByKey, true)
      document.addEventListener('pointerdown', closeOnPressElsewhere, true)
      document.addEventListener('focusin', closeOnPressElsewhere)
      await nextTick()
      choice.value?.querySelector('input')?.focus({ preventScroll: true })
    }

    /**
     * ⛔ A press with the mouse moves no focus: the words beside a box take none, and Safari gives
     * none to a box or a button either -- it would go to the window's dialog, which closes the
     * choice before the click arrives. The click itself still comes.
     */
    const keepFocus = (event: MouseEvent) => event.preventDefault()

    return () => (
      <>
        <button
          ref={bell}
          type='button'
          class={[props.buttonClass, props.countsInMenu ? '' : props.crossedClass]}
          aria-expanded={open.value ? 'true' : 'false'}
          aria-label={bellName.value}
          title={bellName.value}
          data-test={props.buttonTest}
          onMousedown={keepFocus}
          onClick={toggle}
        >
          {props.countsInMenu ? (
            <IMdiBellOutline class={props.iconClass} aria-hidden='true' />
          ) : (
            <IMdiBellOffOutline class={props.iconClass} aria-hidden='true' />
          )}
        </button>
        {open.value ? (
          <div
            ref={choice}
            class={cls('chat-bell-choice')}
            role='group'
            aria-label={props.heading}
            data-test='chat-bell-choice'
            onMousedown={keepFocus}
          >
            <div class={cls('chat-bell-title')} aria-hidden='true'>
              {props.heading}
            </div>
            <ChatCheck
              class={cls('chat-bell-box')}
              modelValue={props.countsInMenu}
              boxTest='chat-bell-counts'
              onUpdate:modelValue={(wanted: boolean) => emit('update:countsInMenu', wanted)}
            >
              {t('chatBell.countsInMenu')}
            </ChatCheck>
            <ChatCheck
              class={cls('chat-bell-box')}
              modelValue={props.byEmail}
              boxTest='chat-bell-email'
              onUpdate:modelValue={(wanted: boolean) => emit('update:byEmail', wanted)}
            >
              {props.emailLabel}
            </ChatCheck>
          </div>
        ) : null}
      </>
    )
  },
})
