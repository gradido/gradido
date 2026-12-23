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

  /**
   * A conversation's changes on their way, one after the other: `held` is what the server holds as
   * far as this window knows -- where a refused change goes back to --, `chosen` what the boxes
   * show, `presses` how often each was pressed.
   */
  const newLine = () => ({
    open: 0,
    last: Promise.resolve(),
    held: { countsInMenu: true, byEmail: true },
    chosen: { countsInMenu: true, byEmail: true },
    presses: { countsInMenu: 0, byEmail: 0 },
  })
  /**
   * The window stays while the conversation in it changes: an answer about another one changes
   * nothing here and holds up nothing here (coderabbit, PR #3974). One still saving keeps its line
   * for when the member comes back, so that its changes reach the server in their order.
   */
  const saving = new Map<string, ReturnType<typeof newLine>>()
  let shownNow = conversation()
  let line = newLine()

  const show = () => {
    countsInMenu.value = line.chosen.countsInMenu
    byEmail.value = line.chosen.byEmail
  }

  /**
   * As the server delivers them. Not while a change of the member's own is on its way: a list
   * asked in between would put back what the member has just changed. Watched value by value: what
   * was delivered before a change of theirs says nothing new when only the objects around it do.
   */
  watch(
    [conversation, () => delivered().countsInMenu, () => delivered().byEmail] as const,
    ([shown, counts, email]) => {
      if (shown && shown !== shownNow) {
        shownNow = shown
        line = saving.get(shown) ?? newLine()
      }
      if (line.open === 0) {
        line.held = { countsInMenu: counts, byEmail: email }
        line.chosen = { ...line.held }
      }
      show()
    },
    { immediate: true },
  )

  /** Switched here first and confirmed by the server after, put back where it fails. */
  const choose = (name: keyof Choices, wanted: boolean, save: () => Promise<unknown>) => {
    const mine = line
    const key = shownNow ?? ''
    saving.set(key, mine)
    mine.chosen[name] = wanted
    mine.presses[name] += 1
    const press = mine.presses[name]
    mine.open += 1
    show()
    mine.last = mine.last.then(async () => {
      let taken = false
      try {
        taken = Boolean(await save())
      } catch (error) {
        if (mine === line) {
          toastError((error as Error).message)
        }
      }
      if (taken) {
        mine.held[name] = wanted
      } else if (press === mine.presses[name]) {
        // Only the latest press goes back: a newer one still has its own answer to come.
        mine.chosen[name] = mine.held[name]
      }
      mine.open -= 1
      if (mine === line) {
        show()
      }
      if (mine.open === 0) {
        saving.delete(key)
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
