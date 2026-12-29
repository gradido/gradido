// AI-GENERATED — not an architecture reference
import { fileLinkService } from 'shared/browser'
import { describe, expect, it } from 'vitest'
import { chatTextParts } from './chatTextParts'

/**
 * The card replaces what the thread found as an address, so a link to files has to reach it
 * whole, key and all: its characters are among those an address may carry, and a full stop after
 * it in a sentence stays out. Which links get a card is `fileLinkService`'s own test (`shared`).
 */
describe('a link to files in a chat message', () => {
  it.each([
    'https://www.swisstransfer.com/d/7f3a9c2e-5b1d-4e8a-9c3f-2d6b8a1e4f70',
    'https://www.swisstransfer.com/dl/018f6c2a-3b4d-7e5f-9a1b-2c3d4e5f6a7b',
    'https://swisstransfer.infomaniak.com/dl/018f6c2b-9c8d-7e6f-8a5b-4c3d2e1f0a9b',
    'https://www.swisstransfer.com/de/d/7f3a9c2e',
    'https://www.dropbox.com/scl/fi/k7m2x9q4t8wzp3n6r1v5c/Bericht.pdf?rlkey=q2w3e4r5t6y7u8i9o0p1a2s3d&dl=0',
    'https://drive.google.com/file/d/1QwErTyUiOpAsDfGhJkLzXcVbNm123456/view?usp=drive_link',
    'https://1drv.ms/u/c/1a2b3c4d5e6f7a8b/EQwErTyUiOpAsDfGhJkLzXcBQwErTyUiOpAsDfGhJkLzXc?e=AbC123',
    'https://we.tl/t-Qw3Er5Ty7U',
    'https://1drv.ms/u/s!AqWeRtYuIoPaSdFgHjKlZxCv?e=AbC123',
  ])('is found whole: %s', (url) => {
    const parts = chatTextParts(`Hier ist die Datei: ${url}. Danke!`)
    expect(parts.filter((part) => part.type === 'url')).toEqual([{ type: 'url', value: url }])
    expect(fileLinkService(parts[1].value)).not.toBeNull()
  })
})
