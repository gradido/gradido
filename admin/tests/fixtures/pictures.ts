// AI-GENERATED — not an architecture reference
import { expect, type Locator } from '@playwright/test'

// a picture as it is chosen on the device, and one as the server hands it out
export const CHOSEN = {
  name: 'shot.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwEAIAAAB+uTcLAAABBklEQVR42u3RzXHDIBQA4SRixo1A+dCD65FKAD0fkGLFds572e/E6OchtN8R9/vtNkrUZeslWlp73ms61yVq2nrZa1pHiZa2nqOmtZe9pa2XuY52PtNz1GUbx7uXOfk553w+alrHnHPcfZtWoi3HjuPvjnPaZfJzx3Gdky9zyuuXj/w755+znJPHy1mWD2eZ65Hfr3/4Dy2t85//fAllAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYA9eBu9Qvja8RgAAAABJRU5ErkJggg==',
    'base64',
  ),
}
/** The chosen picture as it is sent: a JPEG of its size. */
export const SENT_PICTURE = { data: expect.stringMatching(/^\/9j\//), width: 64, height: 48 }
export const SERVED_PICTURE =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAwb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCUAyjf/9k='
/** What names a picture in a list or a thread. */
export const picture = (last: number) => ({
  imageUuid: `50000000-0000-4000-8000-00000000000${last}`,
  width: 640,
  height: 480,
})

/** The chosen picture pasted into `field`, as a screenshot is. */
export const pasteChosen = (field: Locator) =>
  field.evaluate(
    (element, bytes) => {
      const clipboard = new DataTransfer()
      clipboard.items.add(new File([new Uint8Array(bytes)], 'shot.png', { type: 'image/png' }))
      element.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }),
      )
    },
    [...CHOSEN.buffer],
  )
