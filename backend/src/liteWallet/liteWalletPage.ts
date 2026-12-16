// AI-GENERATED — not an architecture reference

import { hasPhraseInLocale, translateForLocale } from 'core'
import { CONFIG } from '@/config'
import { html } from '@/server/html'

/**
 * The language of a page for whoever is not signed in yet: the first one of the browser's
 * Accept-Language that has the lite wallet's words, else English.
 */
export const languageOf = (request: Request): string =>
  (request.headers.get('accept-language') ?? '')
    .split(',')
    .map((range) => range.split(';')[0].trim().slice(0, 2).toLowerCase())
    .find((language) => hasPhraseInLocale(language, 'liteWallet.signIn')) ?? 'en'

export const liteWalletText =
  (language: string) =>
  (key: string, values?: Record<string, string>): string =>
    translateForLocale(language, `liteWallet.${key}`, values)

/*
  The look of the Mithril wallet's sign-in, in what a browser of 2010 understands: no variables,
  no flex, no web font, no picture. Where a rule is not understood (rounded corners, the
  gradient, the dark colours) the page stays usable without it, and without any style at all.
  Colours: frontend-mithril/src/styles/_design-tokens.scss and gradido-template-dark.scss.
*/
const STYLE = [
  'body{margin:0;background:#f5f5f5;color:#383838;font-family:"Open Sans",Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5}',
  '.page{max-width:540px;margin:0 auto;padding:24px 12px}',
  'h1{font-size:28px;font-weight:600;text-align:center;margin:24px 0 8px}',
  '.slogan{text-align:center;margin:0 0 24px}',
  '.card{background:#fff;border-radius:31px;padding:24px;box-shadow:0 2px 12px rgba(0,0,0,.08)}',
  '.card br{display:none}',
  'label{display:block;margin-bottom:4px}',
  '.field{box-sizing:border-box;width:100%;height:50px;padding:6px 16px;border:1px solid #dee2e6;border-radius:17px;font:inherit;background:#fff;color:inherit}',
  'button{width:100%;padding:10px 50px;border:0;border-radius:26px;background:#c58d38;background:linear-gradient(135deg,#f9cd69 2%,#c58d38 55%);color:#fff;font:inherit;font-size:14px;letter-spacing:.05em;cursor:pointer}',
  '.error{color:#c62828}',
  'a{color:#0e79bc}',
  '.footer,.links{text-align:center}',
  '@media (prefers-color-scheme:dark){body{background:#17181a;color:#e4e4e4}.card{background:#2a2c30;box-shadow:none}.field{background:#17181a;border-color:#34363b}.error{color:#ef5350}a{color:#4aa3df}}',
].join('\n')

/**
 * A whole page of the lite wallet: the community's name, the card with `card` in it, and the
 * way to the full wallet. ⛔ `card` is markup and goes in as it is: every value in it has to
 * have been written with `html` already.
 */
export function liteWalletPage(language: string, title: string, card: string[]): string {
  const t = liteWalletText(language)
  return [
    '<!doctype html>',
    html`<html lang="${language}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex">',
    html`<title>${title} – ${CONFIG.COMMUNITY_NAME}</title>`,
    `<style>\n${STYLE}\n</style>`,
    '</head>',
    '<body>',
    '<div class="page">',
    html`<h1>${CONFIG.COMMUNITY_NAME}</h1>`,
    html`<p class="slogan">${t('slogan')}</p>`,
    '<div class="card">',
    ...card,
    '</div>',
    html`<p class="footer"><a href="/">${t('fullVersion')}</a></p>`,
    '</div>',
    '</body>',
    '</html>',
    '',
  ].join('\n')
}
