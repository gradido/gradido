// AI-GENERATED — not an architecture reference
import { computed, ref, shallowRef } from 'vue'
import type { ChatImage } from '@/components/Chat/ChatBubbleImage'
import { usePictureOpening } from '@/composables/usePictureOpening'
import { ChatImageError } from '@/utils/chatImage'
import { type ChosenPicture, type PictureInput, pictureInput } from '@/utils/messagePicture'
import { fileLinkRules } from '@/validationSchemas'

/** What goes with the words, as the server takes it. `image` undefined: as it was before. */
export type Attached = { fileLink: string | null; image: PictureInput | null | undefined }

/**
 * What the member puts beside the words of a contribution, of a support request or of a message in
 * their threads: one picture and a link to files. The form holds it, `<MessageAttachments />`
 * around the field of the words shows it.
 */
export function useAttachments() {
  const picture = shallowRef<ChosenPicture | null>(null)
  const { opening, problem, open, choose, forget } = usePictureOpening((chosen) => {
    picture.value = chosen
    removed = false
  })
  const fileLink = ref('')
  // the field stands once the hint to SwissTransfer was opened, and where there is a link
  const fileLinkShown = ref(false)
  /** the picture that was there before, as it was opened: untouched, it is not sent again */
  let kept: ChosenPicture | null = null
  let hasStored = false
  /** what stood there was taken off, also where the one there before never came */
  let removed = false

  const link = computed(() => fileLink.value.trim() || null)
  /** What the link takes of the room of words it goes under (withFileLink). */
  const linkLength = computed(() => (link.value ? link.value.length + 1 : 0))
  /** Whether the words may go: a picture still being opened would stay behind. */
  const ready = computed(() => !opening.value && fileLinkRules.isValidSync(fileLink.value))
  const isEmpty = computed(() => !picture.value && !link.value)

  const removePicture = () => {
    forget()
    picture.value = null
    removed = hasStored
  }
  const clear = () => {
    removePicture()
    kept = null
    hasStored = false
    removed = false
    fileLink.value = ''
    fileLinkShown.value = false
  }

  /**
   * Begins with what is there already. `load` hands out its picture, as base64; where that fails the
   * member reads so, and the picture stays as it is.
   */
  const beginWith = async (
    { fileLink: address, image }: { fileLink?: string | null; image?: ChatImage | null },
    load: (imageUuid: string) => Promise<string | null>,
  ) => {
    fileLink.value = address ?? ''
    fileLinkShown.value = !!address
    const stored = async (imageUuid: string) => {
      const base64 = await load(imageUuid).catch(() => null)
      if (!base64) {
        throw new ChatImageError('MISSING')
      }
      return new File([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], 'picture.jpg')
    }
    if (image) {
      hasStored = true
      kept = await open(stored(image.imageUuid))
    }
  }

  /** What is sent, the picture made small; throws where it does not become small enough. */
  const input = async (): Promise<Attached> => ({
    fileLink: link.value,
    image: picture.value === kept && !removed ? undefined : await pictureInput(picture.value),
  })

  return {
    picture,
    opening,
    problem,
    open,
    choose,
    fileLink,
    fileLinkShown,
    linkLength,
    ready,
    isEmpty,
    removePicture,
    clear,
    beginWith,
    input,
  }
}
export type Attachments = ReturnType<typeof useAttachments>
