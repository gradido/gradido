// AI-GENERATED — not an architecture reference
import { memberAlias } from '@frontend/utils/gradidoAddress'
import { CONTACT_MAX_LINES, contactLines } from '@frontend/utils/gradidoCard'
import m from 'mithril'
import {
  type CardChoice,
  type CardMember,
  downloadCard,
  drawCard,
  printCardSheet,
} from '@/browser/gradidoCard'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { toastError } from '@/components/ui/Toasts'
import { Attempt } from '@/data/Attempt'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { avatarFull } from '@/graphql/member'
import { t } from '@/i18n'
import { avatarFullSchema } from '@/schema'
import { cardContact, cardContactHeading, cardRealName } from '@/store/gradidoCard'
import download from '~icons/bi/download'
import printer from '~icons/bi/printer'
import classes from './GradidoCard.module.css'

// how long typing rests before the card is drawn anew
const DRAW_AFTER_MS = 250

/**
 * Settings > Gradido card: the card of the member's address as it comes out of the printer, with
 * the lines they type onto it, to be printed or taken as a picture.
 */
export class GradidoCard implements m.ClassComponent {
  readonly #contact = cardContact.forSignedInMember()
  readonly #heading = cardContactHeading.forSignedInMember()
  readonly #realName = cardRealName.forSignedInMember()
  readonly #preview = new Attempt<string>()
  #drawTimer?: ReturnType<typeof setTimeout>
  #needsAlias = false

  oninit() {
    this.#draw()
  }

  onremove() {
    clearTimeout(this.#drawTimer)
  }

  /**
   * The member, where they have a user name: a card shows a name, for good, and not the
   * identifier that stands in for one too short for an address.
   */
  get #member(): CardMember | undefined {
    const { member } = session.state
    return member?.alias && memberAlias(member.alias, member.gradidoID) === member.alias
      ? { ...member, alias: member.alias }
      : undefined
  }

  get #choice() {
    return {
      contact: contactLines(this.#contact.state.split('\n')),
      heading: this.#heading.state === '1',
      realName: this.#realName.state === '1',
    }
  }

  // on the screen with the small picture, which the wallet has already
  #draw() {
    const member = this.#member
    if (member) {
      const choice = this.#choice
      this.#preview.start(() => drawCard(member, choice, member.avatar))
    }
  }

  // With the picture in the size of the print. What was handed over is what is shown after it.
  async #handOver(member: CardMember, give: (card: string, choice: CardChoice) => unknown) {
    const picture = await request(avatarFull, {}, avatarFullSchema)
    try {
      // a card without the picture is still a card: it shows the member's letters
      const avatar = picture.success ? picture.value.avatarFull : null
      const choice = this.#choice
      const card = await drawCard(member, choice, avatar)
      await give(card, choice)
      this.#preview.start(async () => card)
    } catch (error) {
      toastError(String(error))
    }
  }

  #tick(
    store: ReturnType<typeof cardRealName.forSignedInMember>,
    attrs: m.Attributes,
    label: m.Children,
  ) {
    return m(
      '.form-check.small',
      m('input.form-check-input', {
        ...attrs,
        type: 'checkbox',
        checked: store.state === '1',
        onchange: (event: Event & { target: HTMLInputElement }) => {
          store.set(event.target.checked ? '1' : '0')
          this.#draw()
        },
      }),
      m('label.form-check-label', { for: attrs.id }, label),
    )
  }

  #view() {
    if (!this.#member) {
      return m(
        '.small',
        { class: classes.empty, 'data-test': 'gradido-card-empty' },
        t('gradido-card.needs-username'),
      )
    }
    return m(
      'div',
      { class: classes.place },
      m(
        Placeholder,
        // a bank card's sides, 85.6 by 54 mm, at the width of the place
        { type: PlaceholderType.Block, height: '15.1rem', waitFor: this.#preview },
        m('img', {
          src: this.#preview.value,
          class: classes.preview,
          alt: t('gradido-card.title'),
          'data-test': 'gradido-card-preview',
        }),
      ),
    )
  }

  #fields() {
    const contact = this.#contact.state
    const tooMany = contact.split('\n').filter((line) => line.trim()).length > CONTACT_MAX_LINES
    return [
      m(
        '.d-flex.align-items-center.gap-3.mb-1',
        m('span.fw-bold#gradido-card-real-name', t('gradido-card.real-name')),
        this.#tick(
          this.#realName,
          {
            id: 'gradido-card-print-real-name',
            // its own words are only "print it"
            'aria-labelledby': 'gradido-card-real-name gradido-card-real-name-print',
          },
          m('span#gradido-card-real-name-print', t('gradido-card.real-name-print')),
        ),
      ),
      m('.small.text-muted.mb-3', t('gradido-card.real-name-hint')),
      m(
        '.d-flex.align-items-center.gap-3.mb-1',
        m('label.fw-bold.mb-0', { for: 'gradido-card-contact' }, t('gradido-card.contact')),
        this.#tick(
          this.#heading,
          { id: 'gradido-card-print-heading' },
          t('gradido-card.contact-print-heading'),
        ),
      ),
      m('textarea.form-control#gradido-card-contact', {
        value: contact,
        rows: 5,
        // the template's height of a field would override `rows`
        style: { height: 'auto' },
        placeholder: t('gradido-card.contact-placeholder'),
        oninput: (event: InputEvent & { target: HTMLTextAreaElement }) => {
          this.#contact.set(event.target.value)
          clearTimeout(this.#drawTimer)
          this.#drawTimer = setTimeout(() => this.#draw(), DRAW_AFTER_MS)
        },
      }),
      m(
        '.small.mt-2',
        {
          class: tooMany ? 'text-warning' : 'text-muted',
          'data-test': 'gradido-card-contact-count',
        },
        tooMany
          ? t('gradido-card.contact-too-many', { max: CONTACT_MAX_LINES })
          : t('gradido-card.contact-count', {
              count: this.#choice.contact.length,
              max: CONTACT_MAX_LINES,
            }),
      ),
      m('.small.text-muted.mt-1', t('gradido-card.contact-hint')),
    ]
  }

  view() {
    // the name to ask for first, or the card handed to `give`
    const handOver = (give: (card: string, member: CardMember, choice: CardChoice) => unknown) => {
      const member = this.#member
      if (!member) {
        this.#needsAlias = true
        return
      }
      return this.#handOver(member, (card, choice) => give(card, member, choice))
    }
    const closeHint = () => {
      this.#needsAlias = false
    }
    return m(
      SettingsSection,
      { title: t('settings.menu.gradido-card') },
      m(
        '.mb-5',
        m('.h3', t('gradido-card.title')),
        m('.small.mb-3', t('gradido-card.description')),
        m(
          '.row.mb-3',
          m('.col-12.col-md-auto.mb-3', this.#view()),
          m('.col-12.col-md', this.#fields()),
        ),
        m(
          '.row',
          m(
            '.col-12.col-md-6.mb-3',
            m(
              BusyButton,
              {
                class: 'btn-gradido',
                'data-test': 'print-gradido-sheet',
                onclick: () => handOver(printCardSheet),
              },
              icon(printer, { class: 'me-1' }),
              ` ${t('gradido-card.sheet')}`,
            ),
            m('.small.mt-2', t('gradido-card.sheet-hint')),
          ),
          m(
            '.col-12.col-md-6.mb-3',
            m(
              BusyButton,
              {
                class: 'btn-secondary',
                'data-test': 'download-gradido-card',
                onclick: () =>
                  handOver((card, member, { realName }) => downloadCard(card, member, realName)),
              },
              icon(download, { class: 'me-1' }),
              ` ${t('gradido-card.download')}`,
            ),
            m('.small.mt-2', t('gradido-card.download-hint')),
          ),
        ),
      ),
      this.#needsAlias
        ? m(
            Modal,
            {
              title: t('gradido-card.needs-username-title'),
              onclose: closeHint,
              footer: m(
                'button.btn.btn-success',
                { type: 'button', onclick: closeHint },
                t('form.ok'),
              ),
              'data-test': 'gradido-card-needs-username',
            },
            t('gradido-card.needs-username'),
          )
        : undefined,
    )
  }
}
