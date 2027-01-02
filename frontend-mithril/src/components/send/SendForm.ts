// AI-GENERATED — not an architecture reference
import './SendForm.css'
import { linkAmountMax } from '@frontend/constants'
import { offersEmojiPicker } from '@frontend/utils/emojiChoice'
import m from 'mithril'
import * as v from 'valibot'
import { BASE_PATH } from '@/browser/basePath'
import { SegmentedNav } from '@/components/layout/dashboard/SegmentedNav'
import { CommunitySwitch } from '@/components/send/CommunitySwitch'
import { SendPicture, type SendPictureValue } from '@/components/send/SendPicture'
import { BusyButton } from '@/components/ui/BusyButton'
import { EmojiPicker } from '@/components/ui/EmojiPicker'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { icon } from '@/components/ui/icon'
import type { SendTab } from '@/data/Send.logic'
import { t } from '@/i18n'
import {
  amountSchema,
  type Community,
  memoSchema,
  messageSchema,
  recipientFieldSchema,
  subjectSchema,
} from '@/schema'
import emailFast from '~icons/mdi/email-fast-outline'
import linkVariant from '~icons/mdi/link-variant'

/** What is typed, kept by the page: the check's "Zurück" finds it again. */
export type SendDraft = { identifier: string; amount: string; memo: string; subject: string }

/** The rule of the form of a tab; `fixedRecipient`: the address names who it goes to. */
export function sendFormSchema(
  tab: SendTab,
  communities: Community[],
  balance: number,
  fixedRecipient: boolean,
) {
  const identifier = recipientFieldSchema(communities)
  const asked = tab !== 'link' && !fixedRecipient
  if (tab === 'email') {
    const letter = { subject: subjectSchema(), memo: messageSchema() }
    return asked ? v.object({ identifier, ...letter }) : v.object(letter)
  }
  const amount = amountSchema(tab === 'link' ? linkAmountMax(balance) : balance)
  return asked
    ? v.object({ identifier, amount, memo: memoSchema() })
    : v.object({ amount, memo: memoSchema() })
}
export type SendValues = v.InferOutput<ReturnType<typeof sendFormSchema>>

export type SendFormAttrs = {
  tab: SendTab
  draft: SendDraft
  communities: Community[]
  community: Community
  /** the recipient the address names, once the server said who it is */
  fixedRecipient?: string
  balance: number
  picture: SendPictureValue | null
  onpicture: (picture: SendPictureValue | null) => void
  ontab: (tab: SendTab) => void
  onchoose: (community: Community) => void
  onsubmit: (values: SendValues) => unknown
  onback: () => void
}

const TABS: { tab: SendTab; label: () => string; icon: () => m.Children }[] = [
  {
    tab: 'send',
    label: () => t('send_gdd'),
    icon: () =>
      m('img.svg-icon', { src: `${BASE_PATH}/img/svg/gdd_coin_sw.svg`, height: 20, alt: '' }),
  },
  {
    tab: 'link',
    label: () => t('send_per_link'),
    icon: () => icon(linkVariant, { height: '20', class: 'svg-icon' }),
  },
  {
    tab: 'email',
    label: () => t('send_email'),
    icon: () => icon(emailFast, { height: '20', class: 'svg-icon' }),
  },
]

/** The form of the three ways: Gradido to a member, a link to hand on, a letter. */
export class SendForm implements m.ClassComponent<SendFormAttrs> {
  // a link into the wallet may end on the form (the admin's): the router scrolls only to what
  // stands already, and where the navbar stays at the top the form comes to its lower edge
  oncreate({ dom }: m.VnodeDOM<SendFormAttrs>) {
    if (location.hash !== '#send-form' || !(dom instanceof HTMLElement)) {
      return
    }
    const bar = document.querySelector('.navbar-element')
    const stays = bar && getComputedStyle(bar).position === 'fixed'
    dom.style.scrollMarginTop = stays ? `${Math.ceil(bar.getBoundingClientRect().bottom)}px` : ''
    dom.scrollIntoView({ block: 'start' })
  }

  view({ attrs }: m.Vnode<SendFormAttrs>) {
    const { tab, draft, communities, community, fixedRecipient, balance } = attrs
    const schema = sendFormSchema(tab, communities, balance, fixedRecipient !== undefined)
    const empty = tab === 'send' && balance <= 0
    const recipientField = recipientFieldSchema(communities)
    // the community named in the recipient field settles it, also in what the check gave back
    const typed = v.safeParse(recipientField, draft.identifier)
    const named = typed.success && typed.output.community !== undefined
    return m(
      '#send-form.transaction-form',
      m(
        '.row',
        m(
          '.col-12',
          m(
            '.card.app-box-shadow.gradido-border-radius',
            m(
              '.card-body.p-4',
              m(
                Form<typeof schema>,
                {
                  key: tab,
                  role: 'form',
                  schema,
                  onsubmit: attrs.onsubmit,
                  submitBusyButton: m(
                    BusyButton,
                    { class: 'btn-gradido' },
                    tab === 'email' ? t('form.sendEmail') : t('form.check_now'),
                  ),
                  submitPlaceClass: empty ? 'd-none' : undefined,
                  oncancel: attrs.onback,
                  cancel: t('back'),
                  buttonRowClass: 'send-form-buttons mt-3',
                },
                this.#tabs(attrs),
                tab === 'link' && this.#linkHead(),
                m(
                  '.row.mb-4',
                  m(
                    '.col',
                    m(
                      '.row',
                      tab !== 'link' && [
                        m(
                          '.col-12.mb-4',
                          m('.row', m('.col', t('form.recipientCommunity'))),
                          m(
                            '.row',
                            m(
                              '.col.fw-bold',
                              m(CommunitySwitch, {
                                communities,
                                chosen: community,
                                fixed: named || fixedRecipient !== undefined,
                                onchoose: attrs.onchoose,
                              }),
                            ),
                          ),
                        ),
                        m(
                          '.col-12',
                          fixedRecipient === undefined
                            ? m(Field<typeof recipientField>, {
                                label: t('form.recipient'),
                                name: 'identifier',
                                placeholder: t('form.identifier'),
                                schema: recipientField,
                                defaultValue: draft.identifier,
                                disabled: empty,
                                oninput: (recipient, typed) => {
                                  draft.identifier = typed
                                  if (recipient?.community) {
                                    attrs.onchoose(recipient.community)
                                  }
                                },
                              })
                            : m(
                                '.mb-4',
                                m('.row.mb-4', m('.col', t('form.recipient'))),
                                m('.row.mb-4', m('.col.fw-bold', fixedRecipient)),
                              ),
                        ),
                      ],
                      'amount' in schema.entries &&
                        m(
                          '.col-12.col-lg-6',
                          m(Field, {
                            label: t('form.amount'),
                            name: 'amount',
                            inputmode: 'decimal',
                            placeholder: '0.01',
                            schema: schema.entries.amount,
                            defaultValue: draft.amount,
                            disabled: empty,
                            oninput: (_amount, typed) => {
                              draft.amount = typed
                            },
                          }),
                        ),
                      'subject' in schema.entries &&
                        m(
                          '.col-12',
                          m(Field, {
                            label: t('form.subject'),
                            name: 'subject',
                            placeholder: t('form.subject'),
                            schema: subjectSchema(),
                            defaultValue: draft.subject,
                            oninput: (_subject, typed) => {
                              draft.subject = typed
                            },
                          }),
                        ),
                    ),
                  ),
                ),
                m(
                  '.row',
                  m(
                    '.col',
                    m(
                      '.memo-with-emoji',
                      m(Field, {
                        label: t('form.message'),
                        name: 'memo',
                        placeholder: t('form.message'),
                        textarea: true,
                        rows: 4,
                        schema: schema.entries.memo,
                        defaultValue: draft.memo,
                        disabled: empty,
                        oninput: (_memo, typed) => {
                          draft.memo = typed
                        },
                      }),
                      // at a computer only, and not at a field that takes no words
                      offersEmojiPicker() &&
                        !empty &&
                        m(EmojiPicker, { fieldId: 'memo-input-field', corner: true }),
                    ),
                  ),
                ),
                tab === 'send' &&
                  !empty &&
                  m(SendPicture, {
                    picture: attrs.picture,
                    foreign: community.foreign,
                    onchange: attrs.onpicture,
                  }),
                empty && m('.text-danger.mt-5', t('form.no_gdd_available')),
              ),
            ),
          ),
        ),
      ),
    )
  }

  #tabs({ tab, ontab }: SendFormAttrs) {
    return m(SegmentedNav, {
      class: 'send-tabs',
      style: { marginBottom: '20px' },
      spacer: false,
      items: TABS.map((each) => ({
        key: each.tab,
        label: each.label(),
        icon: each.icon(),
        active: each.tab === tab,
        onclick: () => ontab(each.tab),
      })),
    })
  }

  #linkHead() {
    return [
      m(
        '.greeting-entry.mt-4',
        { 'data-test': 'send-greeting-entry' },
        m('img.greeting-entry-motif', {
          src: `${BASE_PATH}/img/thank-you-greeting/morning-light.svg`,
          alt: '',
          width: 360,
          height: 250,
        }),
        m(
          '.greeting-entry-text',
          m('.greeting-entry-title', t('thank-you-greeting.name')),
          m('.greeting-entry-lead.small', t('thank-you-greeting.entry.text')),
          m(
            m.route.Link,
            {
              href: '/thank-you-greeting',
              class: 'greeting-entry-link',
              'data-test': 'send-greeting-link',
            },
            t('thank-you-greeting.entry.write'),
          ),
        ),
      ),
      m(
        '.mt-4.mb-4',
        m('h2.alert-heading', t('gdd_per_link.header')),
        m('div', t('gdd_per_link.choose-amount')),
      ),
    ]
  }
}
