// AI-GENERATED — not an architecture reference
import { linkAmountMax } from '@frontend/constants'
import { chatImageProblemWords, chatImageRefusal, encodeChatImage } from '@frontend/utils/chatImage'
import { memberAlias } from '@frontend/utils/gradidoAddress'
import { lineFromMemo } from '@frontend/utils/thankYouGreeting'
import {
  encodeThankYouPictures,
  THANK_YOU_PICTURE_SMALL,
  thankYouPictureInput,
} from '@frontend/utils/thankYouPicture'
import m from 'mithril'
import { emailSchema, RECIPIENT_NOT_FOUND, USER_NOT_FOUND } from 'shared/browser'
import * as v from 'valibot'
import { backOrOverview } from '@/browser/back'
import { chatImageProblem } from '@/browser/chatImage'
import { GreetingDone, type GreetingDoneAttrs } from '@/components/greeting/GreetingDone'
import { LinkMade } from '@/components/send/LinkMade'
import { RecipientNotFound } from '@/components/send/RecipientNotFound'
import { SendCheck } from '@/components/send/SendCheck'
import { type SendDraft, SendForm, type SendValues } from '@/components/send/SendForm'
import { type SendPictureValue, sendPictureShown } from '@/components/send/SendPicture'
import { SendResult } from '@/components/send/SendResult'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { toastError } from '@/components/ui/Toasts'
import { linkDraft } from '@/data/linkDraft'
import { balance, communities, Resource } from '@/data/Resource'
import { findCommunity, type SendTab, sendEmailRefusal, sendTabSchema } from '@/data/Send.logic'
import { request } from '@/graphql/client'
import { recipient, sendCoins, sendEmail } from '@/graphql/send'
import { addThankYouGreetingPicture, createTransactionLink } from '@/graphql/transactionLinks'
import { n, t } from '@/i18n'
import { type Community, createdLinkSchema, recipientSchema } from '@/schema'
import { booleanAnswer } from '@/schema/Answer'

/** How long "Jetzt prüfen" waits for the server, before the form is the member's again. */
const RECIPIENT_CHECK_MAX_MS = 15_000

/** The picture as `sendCoins` takes it: the motif, or the photo made small now, right before it goes. */
async function pictureArguments(picture: SendPictureValue | null) {
  if (!picture) {
    return {}
  }
  if ('motif' in picture) {
    return { motif: picture.motif }
  }
  const small = await encodeChatImage(
    picture.photo.source,
    picture.photo.edit,
    THANK_YOU_PICTURE_SMALL,
  )
  return { picture: thankYouPictureInput(small) }
}

/**
 * Who the member of `community` is, or nothing where no answer came in time: a line that gives
 * none must not hold the form, it is the whole of the member's work.
 */
async function askRecipient(identifier: string, community: Community) {
  let giveUp = 0
  const tooLate = new Promise<undefined>((resolve) => {
    giveUp = window.setTimeout(resolve, RECIPIENT_CHECK_MAX_MS)
  })
  const found = await Promise.race([
    request(recipient, { identifier, communityIdentifier: community.uuid }, recipientSchema),
    tooLate,
  ])
  clearTimeout(giveUp)
  return found
}

export type SendAttrs = { communityIdentifier?: string; userIdentifier?: string }

type Step =
  | 'form'
  | 'check'
  | 'sent'
  | 'mailed'
  | 'failed'
  | 'notFound'
  | 'linkMade'
  | 'madeForEmail'

const EMPTY_DRAFT: SendDraft = { identifier: '', amount: '', memo: '', subject: '' }

/** What "Jetzt prüfen" took from the form, as the check shows it and the server gets it. */
type Pressed = {
  tab: SendTab
  // a transfer to a member of this community only
  picture: SendPictureValue | null
  identifier: string
  community: Community
  name: string
  amount: number
  memo: string
}

/**
 * Sending: the form, the check, what became of it. The address may name the recipient
 * (`/send/<community>/<user>`, then fixed), or the community alone, and the tab (`?art=link`).
 */
export class Send implements m.ClassComponent<SendAttrs> {
  #tab: SendTab = 'send'
  #draft: SendDraft = { ...EMPTY_DRAFT }
  // the one chosen in the form; the one the address names comes from the list as it stands
  #community?: Community
  #step: Step = 'form'
  #pressed?: Pressed
  #failure?: { title: string; reason: string }
  /** the link that was made; `address` where it was made to go by mail, the photo as chosen */
  #made?: Pick<GreetingDoneAttrs, 'link' | 'photo' | 'address'>
  // beside the draft: a decoded photo is no text, and goes through no schema
  #picture: SendPictureValue | null = null
  // the recipient the address names: who the server says it is
  // gone elsewhere: what a question answers later says nothing more
  #left = false
  #addressed = new Resource((asked: { identifier: string; communityIdentifier: string }) =>
    request(recipient, asked, recipientSchema),
  )

  async oninit({ attrs: { communityIdentifier, userIdentifier } }: m.Vnode<SendAttrs>) {
    this.#tab = v.parse(sendTabSchema, m.route.param('art')) ?? 'send'
    const duplicated = linkDraft.takeLink()
    if (duplicated) {
      this.#draft = {
        ...EMPTY_DRAFT,
        amount: n(duplicated.amount, 'inText'),
        memo: duplicated.memo,
      }
    }
    balance.ensureLoaded()
    const addressed =
      communityIdentifier && userIdentifier
        ? this.#addressed.ensureLoaded({ identifier: userIdentifier, communityIdentifier })
        : undefined
    await communities.ensureLoaded()
    if (this.#left) {
      return
    }
    if (
      communityIdentifier &&
      communities.value &&
      !findCommunity(communities.value, communityIdentifier)
    ) {
      // a recipient fixed by the address: the page says it, and nothing is sent
      if (!userIdentifier) {
        toastError(t('form.community-not-reachable'))
      }
      return
    }
    await addressed
    if (this.#addressed.error && !this.#left) {
      toastError(this.#addressed.error.message)
    }
  }

  onremove() {
    this.#left = true
  }

  view({ attrs: { communityIdentifier, userIdentifier } }: m.Vnode<SendAttrs>) {
    return m(Placeholder<Community[]>, {
      type: PlaceholderType.Block,
      height: '480px',
      waitFor: communities,
      content: (list) => {
        // from the list as it stands: it may have come only on "try again", after oninit
        const named = communityIdentifier ? findCommunity(list, communityIdentifier) : undefined
        // the recipient of the address stays fixed: never to one of the same name elsewhere
        if (userIdentifier && communityIdentifier && !named) {
          return m(SendResult, {
            failure: { title: t('form.community-not-reachable') },
            onback: () => m.route.set('/send'),
          })
        }
        const community =
          this.#community ?? named ?? list.find(({ foreign }) => !foreign) ?? list[0]
        // an empty account is a balance of 0, not one that did not come
        return m(Placeholder<{ balance: string }>, {
          type: PlaceholderType.Block,
          height: '480px',
          waitFor: balance,
          content: ({ balance: gdd }) =>
            this.#content(list, community, Number(gdd), userIdentifier),
        })
      },
    })
  }

  #content(list: Community[], community: Community, gdd: number, userIdentifier?: string) {
    const pressed = this.#pressed
    const made = this.#made
    switch (this.#step) {
      case 'check':
        return pressed && this.#check(pressed, gdd)
      case 'sent':
        return m(SendResult, {
          message: t('form.send_transaction_success'),
          onback: backOrOverview,
        })
      case 'mailed':
        return m(SendResult, { message: t('form.send_email_success'), onback: backOrOverview })
      case 'failed':
        return m(SendResult, { failure: this.#failure, onback: () => this.#toForm() })
      case 'notFound':
        return (
          pressed &&
          m(RecipientNotFound, {
            identifier: pressed.identifier,
            communityName: pressed.community.name,
            isEmail: v.is(emailSchema, pressed.identifier),
            canChooseCommunity: list.length > 1,
            onsendbyemail: () => this.#sendByEmail(pressed, gdd),
            onchange: () => this.#changeRecipient(userIdentifier),
          })
        )
      case 'linkMade':
        return made && m(LinkMade, { link: made.link, onclose: () => this.#toForm() })
      case 'madeForEmail':
        return (
          made &&
          m(GreetingDone, {
            link: made.link,
            photo: made.photo,
            address: made.address,
            onanother: () => this.#toForm(),
          })
        )
      default: {
        const addressed = this.#addressed.value
        return m(SendForm, {
          tab: this.#tab,
          draft: this.#draft,
          communities: list,
          community,
          fixedRecipient:
            userIdentifier && (addressed ? memberAlias(addressed.alias, addressed.gradidoID) : ''),
          balance: gdd,
          picture: this.#picture,
          onpicture: (picture) => {
            this.#picture = picture
          },
          ontab: (tab) => {
            this.#tab = tab
          },
          onchoose: (chosen) => {
            this.#community = chosen
          },
          onsubmit: (values) => this.#press(values, community, userIdentifier),
          onback: backOrOverview,
        })
      }
    }
  }

  #toForm() {
    this.#step = 'form'
  }

  // the address names the recipient: another one is another address
  #changeRecipient(userIdentifier?: string) {
    if (userIdentifier) {
      m.route.set('/send')
    } else {
      this.#toForm()
    }
  }

  // what was entered is sent: the form is empty for the next one
  #forgetEntries() {
    this.#draft = { ...EMPTY_DRAFT }
    this.#picture = null
  }

  async #press(values: SendValues, chosen: Community, userIdentifier?: string) {
    const typed = 'identifier' in values ? values.identifier : undefined
    const community = typed?.community ?? chosen
    if ('subject' in values) {
      await this.#sendEmail(
        community,
        typed?.user ?? userIdentifier ?? '',
        values.subject,
        values.memo,
      )
      return
    }
    const pressed: Pressed = {
      tab: this.#tab,
      picture: this.#tab === 'send' && !community.foreign ? this.#picture : null,
      identifier: typed?.user ?? userIdentifier ?? '',
      community,
      name: '',
      amount: 'amount' in values ? values.amount : 0,
      memo: values.memo,
    }
    if (userIdentifier) {
      const addressed = this.#addressed.value
      pressed.name = addressed ? memberAlias(addressed.alias, addressed.gradidoID) : ''
    } else if (this.#tab === 'send' && !community.foreign) {
      // the server knows the members of this community: who it is, before anything is sent
      const found = await askRecipient(pressed.identifier, community)
      if (this.#left) {
        return
      }
      if (!found) {
        toastError(t('form.recipient-not-found.no-answer'))
        return
      }
      if (!found.success) {
        // never "no account" because the network was gone: only where the server says so
        if (found.error.message === USER_NOT_FOUND) {
          this.#pressed = pressed
          this.#step = 'notFound'
        } else {
          toastError(found.error.message)
        }
        return
      }
      pressed.name = memberAlias(found.value.alias, found.value.gradidoID)
    }
    this.#pressed = pressed
    this.#step = 'check'
  }

  async #sendEmail(community: Community, identifier: string, subject: string, memo: string) {
    const sent = await request(
      sendEmail,
      {
        recipientCommunityIdentifier: community.uuid,
        recipientIdentifier: identifier,
        subject,
        memo,
      },
      booleanAnswer('sendEmail'),
    )
    if (!sent.success) {
      this.#failure = {
        title: t('form.send_email_error'),
        reason: sendEmailRefusal(sent.error.message),
      }
      this.#step = 'failed'
      return
    }
    this.#forgetEntries()
    this.#step = 'mailed'
  }

  #check(pressed: Pressed, gdd: number) {
    if (pressed.tab === 'link') {
      return m(SendCheck, {
        balance: gdd,
        amount: pressed.amount,
        memo: pressed.memo,
        onback: () => this.#toForm(),
        onsend: () => this.#makeLink(pressed),
      })
    }
    return this.#checkSend(pressed, gdd)
  }

  async #makeLink(pressed: Pressed) {
    const made = await request(
      createTransactionLink,
      { amount: String(pressed.amount), memo: pressed.memo },
      createdLinkSchema,
    )
    if (!made.success) {
      toastError(made.error.message)
      return
    }
    this.#made = { link: { ...made.value, greeting: null }, photo: null }
    this.#forgetEntries()
    this.#step = 'linkMade'
    balance.askAnew()
  }

  /**
   * "Dank per E-Mail schicken": the link made of what stands in the form -- a greeting where a
   * picture was chosen, a plain link where none was; the mail itself is the member's own. With a
   * photo the chain of the greeting's page: the small one with the link, the large one after it.
   */
  async #sendByEmail(pressed: Pressed, gdd: number) {
    // a link holds a little more than its amount: that is changed in the form
    const amountMax = linkAmountMax(gdd)
    if (pressed.amount > amountMax) {
      toastError(t('form.validation.amount.max', { max: amountMax }))
      this.#toForm()
      return
    }
    const chosen = pressed.picture
    try {
      const pictures =
        chosen && 'photo' in chosen
          ? await encodeThankYouPictures(chosen.photo.source, chosen.photo.edit)
          : null
      // an address says nothing about a name, and on the card it would stand printed
      const greeting = chosen && {
        ...(pictures
          ? { picture: thankYouPictureInput(pictures.small) }
          : { motif: 'motif' in chosen ? chosen.motif : null }),
        line: lineFromMemo(pressed.memo),
        recipientName: null,
      }
      const made = await request(
        createTransactionLink,
        { amount: String(pressed.amount), memo: pressed.memo, ...(greeting ? { greeting } : {}) },
        createdLinkSchema,
      )
      if (!made.success) {
        toastError(
          chatImageRefusal(made.error) === 'IMAGE_NOT_ACCEPTED'
            ? t('chatThread.imageNotAccepted')
            : made.error.message,
        )
        return
      }
      if (pictures?.large) {
        // the greeting stands without it: the card shows the small one
        await request(
          addThankYouGreetingPicture,
          { linkId: made.value.id, picture: thankYouPictureInput(pictures.large) },
          booleanAnswer('addThankYouGreetingPicture'),
        )
      }
      this.#made = {
        link: made.value,
        photo: chosen && 'photo' in chosen ? chosen.photo.preview : null,
        address: pressed.identifier,
      }
      this.#forgetEntries()
      this.#step = 'madeForEmail'
      balance.askAnew()
    } catch (problem) {
      // the photo could not be made small enough: the form stands as it was
      toastError(chatImageProblemWords(chatImageProblem(problem), t))
      this.#toForm()
    }
  }

  #checkSend(pressed: Pressed, gdd: number) {
    const shown = sendPictureShown(pressed.picture)
    return m(SendCheck, {
      balance: gdd,
      amount: pressed.amount,
      memo: pressed.memo,
      recipient: {
        name: pressed.name || pressed.identifier,
        community: pressed.community.name,
        picture:
          shown &&
          m('img.transaction-confirm-picture', {
            src: shown.src,
            alt: shown.name,
            width: 360,
            height: 250,
          }),
      },
      onback: () => this.#toForm(),
      onsend: () => this.#send(pressed),
    })
  }

  async #send(pressed: Pressed) {
    let picture: Awaited<ReturnType<typeof pictureArguments>>
    try {
      picture = await pictureArguments(pressed.picture)
    } catch (problem) {
      // the photo cannot be made small enough: nothing is sent, and the form stands as it was
      toastError(chatImageProblemWords(chatImageProblem(problem), t))
      this.#toForm()
      return
    }
    const sent = await request(
      sendCoins,
      {
        recipientCommunityIdentifier: pressed.community.uuid,
        recipientIdentifier: pressed.identifier,
        amount: String(pressed.amount),
        memo: pressed.memo,
        ...picture,
      },
      booleanAnswer('sendCoins'),
    )
    if (!sent.success) {
      // nobody has that account after all -- in another community, whose answer comes only now,
      // or here, where it is gone since "Jetzt prüfen"
      if (sent.error.message.includes(RECIPIENT_NOT_FOUND) && pressed.identifier) {
        this.#step = 'notFound'
        return
      }
      this.#failure = { title: t('form.send_transaction_error'), reason: sent.error.message }
      this.#step = 'failed'
      return
    }
    this.#forgetEntries()
    this.#step = 'sent'
    balance.askAnew()
  }
}
