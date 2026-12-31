// AI-GENERATED — not an architecture reference
import { expect, type Locator } from '@playwright/test'
import de from '../../src/locales/de.json' with { type: 'json' }

export const FILE = 'https://www.swisstransfer.com/d/7f3a9c2e-5b1d-4e8a-9c3f-2d6b8a1e4f70'
export const OTHER_FILE = 'https://www.swisstransfer.com/d/0b6e1d94-2c7f-4a35-8e10-9f4d3c5b7a21'

export const linkField = (pane: Locator) => pane.getByLabel(de.fileTransfer.field)

/** "Datei" behind the paperclip of `pane`, chosen. */
export const chooseFile = async (pane: Locator) => {
  await pane.getByTestId('attach').click()
  await pane.getByTestId('attach-file').click()
}

/** "Datei" chosen in `pane`, its hint read and closed, and `link` typed into the field it shows. */
export const attachLink = async (pane: Locator, link: string) => {
  await expect(linkField(pane)).toHaveCount(0)
  await chooseFile(pane)
  const hint = pane.page().getByRole('dialog', { name: de.fileTransfer.title })
  await expect(hint).toBeVisible()
  await pane.page().keyboard.press('Escape')
  await expect(hint).toHaveCount(0)
  await linkField(pane).fill(link)
}
