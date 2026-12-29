// AI-GENERATED — not an architecture reference
import { CHAT_IMAGE_MAX_SIDE, DomainError } from 'shared/browser'

/** A picture as it goes with a message: the server's ChatImageInput. */
export interface PictureInput {
  data: string
  width: number
  height: number
}

/** Why a picture cannot go: too large a file, one the browser cannot open, or not small enough. */
export type PictureProblem = 'tooLarge' | 'heic' | 'format' | 'tooBig'

export class PictureError extends DomainError {
  constructor(public readonly problem: PictureProblem) {
    super(`picture: ${problem}`)
  }
}

// The measure of a picture in the wallet (frontend/src/utils/chatImage.js): the area of
// 800 x 600 in its own proportions, and 32 KB of the 35 KB the server takes. Where the lowest
// quality is too large, the area shrinks, twelve times at most.
const SOURCE_MAX_BYTES = 20 * 1024 * 1024
const AREA = 800 * 600
const TARGET_BYTES = 32 * 1024
const QUALITIES = [0.85, 0.75, 0.65, 0.55, 0.45]
const SHRINK = 0.8
const ROUNDS = 12

/** The size a picture is drawn at: whole, in its proportions, never larger than it is. */
export function pictureSize(width: number, height: number, area: number) {
  const scale = Math.min(
    1,
    Math.sqrt(area / (width * height)),
    CHAT_IMAGE_MAX_SIDE / width,
    CHAT_IMAGE_MAX_SIDE / height,
  )
  const side = (length: number) => Math.max(1, Math.round(length * scale))
  return { width: side(width), height: side(height) }
}

function draw(image: ImageBitmap, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new PictureError('format')
  }
  // what is transparent in a PNG would come out black in a JPEG
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)
  return canvas
}

/** The picture of `file` made small for a message; throws a PictureError. */
export async function messagePicture(file: File): Promise<PictureInput> {
  // before anything is decoded: that takes several times the file's size in memory
  if (file.size > SOURCE_MAX_BYTES) {
    throw new PictureError('tooLarge')
  }
  const image = await createImageBitmap(file).catch(() => {
    throw new PictureError(/\.hei[cf]$/i.test(file.name) ? 'heic' : 'format')
  })
  try {
    for (let round = 0; round < ROUNDS; round++) {
      const { width, height } = pictureSize(image.width, image.height, AREA * SHRINK ** round)
      const canvas = draw(image, width, height)
      for (const quality of QUALITIES) {
        const [, data] = canvas.toDataURL('image/jpeg', quality).split(',')
        if (data.length * 0.75 <= TARGET_BYTES) {
          return { data, width, height }
        }
      }
    }
  } finally {
    image.close()
  }
  throw new PictureError('tooBig')
}

/**
 * The picture a paste carries; none where it carries words as well, as a spreadsheet's cells do:
 * those are what was copied.
 */
export function pastedPicture({ clipboardData }: ClipboardEvent): File | undefined {
  if (!clipboardData || clipboardData.getData('text/plain').trim()) {
    return undefined
  }
  return [...clipboardData.files].find(({ type }) => type.startsWith('image/'))
}

/** Whether the server refused a message over its picture. */
export const pictureRefused = (messages: string[]) =>
  messages.some((message) => message.startsWith('CHAT_IMAGE_NOT_ACCEPTED'))
