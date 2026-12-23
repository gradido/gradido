// AI-GENERATED — not an architecture reference
import { ref, watch } from 'vue'
import { pollChatNow } from '@/composables/useChatUpdates'
import { useAppToast } from '@/composables/useToast'

type Choices = { countsInMenu: boolean; byEmail: boolean }

/**
 * The two choices behind the bell of a chat window (ChatBell), as the member set them last:
 * whether the conversation counts at "Chat" in the menu, and whether mails come -- the mute mark
 * the other way round (E-024).
 *
 * `conversation` names the conversation the window shows; empty while it shows none -- a window
 * that only closed is no other conversation. `target` is what the server knows it by, taken when a
 * box is pressed. `delivered` is what the server said about it last. The two `save…` answer
 * whether the server took the change; `saved` runs after the last one on its way.
 */
export function useChatBell<Target>({
  conversation,
  target,
  delivered,
  saveCountsInMenu,
  saveByEmail,
  saved,
}: {
  conversation: () => string | null | undefined
  target: () => Target
  delivered: () => Choices
  saveCountsInMenu: (target: Target, wanted: boolean) => Promise<unknown>
  saveByEmail: (target: Target, wanted: boolean) => Promise<unknown>
  saved?: () => void
}) {
  const { toastError } = useAppToast()
  const countsInMenu = ref(true)
  const byEmail = ref(true)
  /** What the server holds, as far as this window knows: where a refused change goes back to. */
  let held: Choices = { countsInMenu: true, byEmail: true }

  /**
   * The changes on their way, one after the other -- for one conversation. The window stays while
   * the conversation in it changes: an answer about the one before changes nothing here and holds
   * up nothing here (coderabbit, PR #3974).
   */
  let queue = { shown: conversation(), open: 0, last: Promise.resolve() }

  /**
   * As the server delivers them. Not while a change of the member's own is on its way: a list
   * asked in between would put back what the member has just changed. Watched value by value: what
   * was delivered before a change of theirs says nothing new when only the objects around it do.
   */
  watch(
    [conversation, () => delivered().countsInMenu, () => delivered().byEmail] as const,
    ([shown, counts, email]) => {
      if (shown && shown !== queue.shown) {
        queue = { shown, open: 0, last: Promise.resolve() }
      }
      if (queue.open === 0) {
        held = { countsInMenu: counts, byEmail: email }
        countsInMenu.value = held.countsInMenu
        byEmail.value = held.byEmail
      }
    },
    { immediate: true },
  )

  /** Switched here first and confirmed by the server after, put back where it fails. */
  const choose = (name: keyof Choices, wanted: boolean, save: () => Promise<unknown>) => {
    const choice = { countsInMenu, byEmail }[name]
    const mine = queue
    choice.value = wanted
    mine.open += 1
    mine.last = mine.last.then(async () => {
      let taken = false
      try {
        taken = Boolean(await save())
      } catch (error) {
        if (mine === queue) {
          toastError((error as Error).message)
        }
      }
      if (mine === queue) {
        if (taken) {
          held[name] = wanted
        } else if (choice.value === wanted) {
          choice.value = held[name]
        }
      }
      mine.open -= 1
      if (mine.open === 0) {
        saved?.()
      }
    })
  }

  const chooseCountsInMenu = (wanted: boolean) => {
    const pressed = target()
    choose('countsInMenu', wanted, async () => {
      const taken = await saveCountsInMenu(pressed, wanted)
      // The number in the menu is the beat's: asked at once, not at its next turn.
      pollChatNow()
      return taken
    })
  }

  const chooseByEmail = (wanted: boolean) => {
    const pressed = target()
    choose('byEmail', wanted, () => saveByEmail(pressed, wanted))
  }

  return { countsInMenu, byEmail, chooseCountsInMenu, chooseByEmail }
}
