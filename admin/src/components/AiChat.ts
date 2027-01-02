// AI-GENERATED — not an architecture reference

import m, { type ClassComponent, type Vnode, type VnodeDOM } from 'mithril'
import * as v from 'valibot'
import classes from '@/components/AiChat.module.css'
import { toastError, toastSuccess } from '@/components/Toasts'
import {
  BOOTSTRAP_COMMAND,
  chatErrorKey,
  letterParts,
  openPlaces,
  resumed,
  signatureMissing,
  withSignature,
} from '@/data/AiChat.logic'
import { type ChatMessage, chatMessageSchema } from '@/data/AiChat.schema'
import { deleteThread, resumeChat, sendMessage } from '@/graphql/aiChat.graphql'
import { graphqlRequest } from '@/graphql/client'
import { currentLocale, t } from '@/i18n'
import { adminStore } from '@/store/admin.store'
import { creaSignature, keepSupportSignature, supportSignature } from '@/store/creaDrafts.store'
import copyIcon from '~icons/bi/copy'
import closeIcon from '~icons/ic/baseline-close'

// A new message slides in, as Vue's TransitionGroup let it; AiChat.module.css has the classes.
const slideIn = ({ dom }: VnodeDOM) => {
  dom.classList.add('chat-enter-from', 'chat-enter-active')
  requestAnimationFrame(() =>
    requestAnimationFrame(() => dom.classList.replace('chat-enter-from', 'chat-enter-to')),
  )
  dom.addEventListener(
    'transitionend',
    () => dom.classList.remove('chat-enter-active', 'chat-enter-to'),
    {
      once: true,
    },
  )
}

interface Attrs {
  /** the page it stands on: each has a conversation of its own */
  kind: 'moderation' | 'support'
}

const dollars = (cost: number) =>
  new Intl.NumberFormat(currentLocale(), {
    style: 'currency',
    currency: 'USD',
    // a small model's answer costs less than a cent
    maximumFractionDigits: cost < 0.01 ? 4 : 2,
  }).format(cost)

// what is still to be settled before the letter goes stands out
const letterWords = ({ text, open }: { text: string; open: boolean }) =>
  open ? m('mark', text) : text

// A question Crea still writes at while its page is left, and the words not sent by then or in vain,
// for each moderator and chat: the page takes both up again. A support letter takes her a while,
// and the moderator may look at the member's account meanwhile.
const underWay = new Map<string, Promise<unknown>>()
const unsent = new Map<string, string>()

/**
 * Crea's chat in the corner of the contributions page and of the support page: the moderator's
 * running conversation with her. The last one is taken up as the page loads. Where there is none,
 * the moderation's asks Crea for her greeting at once -- on purpose: her answer takes a moment, and
 * the moderator who has Crea is meant to use her. The support's greets with words of the
 * interface: its prompt is many times as long, and every opening of the page would cost as much
 * as a letter.
 *
 * In the support Crea's answer is a letter and, apart from it, hints to the person who sends it:
 * the copy button takes the letter alone. The signature under it is the support's own.
 */
export class AiChat implements ClassComponent<Attrs> {
  private support = false
  private open = false
  private hasBeenOpened = false
  private messages: ChatMessage[] = []
  private threadId = ''
  private draft = ''
  private loading = true
  private clearing = false
  private signature = ''
  // the messages there as the window opened: they stand, the later ones slide in
  private standing = 0
  private scrollDown = false
  private gone = false
  private place = ''

  async oninit({ attrs: { kind } }: Vnode<Attrs>) {
    this.support = kind === 'support'
    this.readSignature()
    this.place = `${kind} ${adminStore.moderator?.gradidoID}`
    await underWay.get(this.place)
    if (this.gone) {
      return
    }
    this.draft = unsent.get(this.place) ?? ''
    unsent.delete(this.place)
    const answer = await graphqlRequest(resumeChat, { kind })
    if (this.gone) {
      return
    }
    if (!answer.success) {
      toastError(t('ai.error-load', { error: answer.error.message }))
      this.loading = false
    } else {
      const stored = v.parse(v.object({ resumeChat: v.array(chatMessageSchema) }), answer.value)
      if (stored.resumeChat.length > 0) {
        ;({ threadId: this.threadId, messages: this.messages } = resumed(stored.resumeChat))
        this.scrollDown = true
        this.loading = false
      } else {
        this.greet()
      }
    }
    m.redraw()
  }

  onremove() {
    this.gone = true
    if (this.draft) {
      unsent.set(this.place, this.draft)
    }
  }

  private readSignature() {
    this.signature = this.support
      ? supportSignature(adminStore.moderator?.gradidoID)
      : creaSignature()
  }

  private greet() {
    if (this.support) {
      this.loading = false
    } else {
      this.send(BOOTSTRAP_COMMAND)
    }
  }

  private async send(text: string) {
    this.loading = true
    if (text !== BOOTSTRAP_COMMAND) {
      this.messages.push({
        content: text,
        role: 'user',
        threadId: null,
        errorCode: null,
        costUsd: null,
      })
      this.scrollDown = true
    }
    const request = graphqlRequest(sendMessage, {
      input: {
        message: text,
        threadId: this.threadId,
        kind: this.support ? 'support' : 'moderation',
      },
    })
    underWay.set(this.place, request)
    const answer = await request
    underWay.delete(this.place)
    const reply = answer.success
      ? v.parse(v.object({ sendMessage: chatMessageSchema }), answer.value).sendMessage
      : undefined
    // what could not be sent stands in the field again, to be sent once more or changed
    if ((!reply || reply.errorCode) && text !== BOOTSTRAP_COMMAND) {
      this.draft = text
    }
    if (this.gone) {
      if (this.draft) {
        unsent.set(this.place, this.draft)
      }
      return
    }
    this.loading = false
    if (reply) {
      // an error reply has no conversation: taking its none would cut the chat loose from it
      if (reply.threadId) {
        this.threadId = reply.threadId
      }
      this.messages.push(reply)
      this.scrollDown = true
    } else if (!answer.success) {
      toastError(t('ai.error-send', { error: answer.error.message }))
    }
    m.redraw()
  }

  private sendDraft() {
    if (this.draft.trim()) {
      const text = this.draft
      this.draft = ''
      this.send(text)
    }
  }

  // an empty window, and Crea greets anew; what stands in the field is not sent yet and stays
  private restart() {
    this.threadId = ''
    this.messages = []
    this.standing = 0
    this.greet()
  }

  private async clear() {
    // pressed twice before the redraw: two greetings would open two conversations
    if (this.loading || this.clearing) {
      return
    }
    // none stored -- nothing sent yet, or an error left none: the fresh start all the same
    if (!this.threadId) {
      this.restart()
      return
    }
    this.clearing = true
    const answer = await graphqlRequest(deleteThread, { threadId: this.threadId })
    if (this.gone) {
      return
    }
    this.clearing = false
    if (answer.success) {
      // false: gone already, swept or cleared in another tab -- nothing to tell
      if (v.parse(v.object({ deleteThread: v.boolean() }), answer.value).deleteThread) {
        toastSuccess(t('ai.chat-thread-deleted'))
      }
      this.restart()
    } else {
      // what is stored is unknown: the window stays as it is
      toastError(t('ai.error-chat-thread-deleted', { error: answer.error.message }))
    }
    m.redraw()
  }

  private async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      toastSuccess(t('copied-to-clipboard'))
    } catch {
      toastError(t('crea.copyFailed'))
    }
  }

  view() {
    return m('div', { class: classes.chatContainer }, [
      this.open
        ? this.chatWindow()
        : // a picture of Crea and no word: the name and the title say what it does
          m('button.btn.btn-md.btn-secondary', {
            type: 'button',
            class: [
              classes.chatToggleButton,
              classes.bgCreaImg,
              this.hasBeenOpened ? '' : classes.slideUpAnimation,
            ].join(' '),
            'aria-label': t('ai.chat-open'),
            title: t('ai.chat-open'),
            onclick: () => {
              this.open = true
              // the signature may have changed in Crea's window meanwhile
              this.readSignature()
              this.standing = this.messages.length
              this.scrollDown = this.messages.length > 0
            },
          }),
    ])
  }

  private chatWindow() {
    const scroll = ({ dom }: VnodeDOM) => {
      if (this.scrollDown) {
        this.scrollDown = false
        dom.scrollTo({ top: dom.scrollHeight, behavior: 'smooth' })
      }
    }
    return m('div', { class: classes.chatWindow }, [
      m(
        '.d-flex.justify-content-start',
        m(
          'button.btn.btn-md.btn-light.chat-close-button.phone-icon-btn.mt-1.ms-1.btn-sm',
          {
            type: 'button',
            'aria-label': t('close'),
            onclick: () => {
              this.open = false
              this.hasBeenOpened = true
            },
          },
          m.trust(closeIcon),
        ),
      ),
      m(
        'div',
        { class: classes.messagesScrollContainer, oncreate: scroll, onupdate: scroll },
        m(
          'div',
          { class: classes.messages },
          this.support && !this.loading && this.messages.length === 0
            ? m('div', { class: `${classes.message} assistant` }, [
                m('.inner-container', { class: classes.messageContent }, t('ai.support-greeting')),
              ])
            : this.messages.map((message, index) => this.message(message, index)),
        ),
      ),
      this.support ? this.signatureField() : null,
      !this.support && signatureMissing(this.messages, this.signature)
        ? m(
            'p.mb-0.px-2.pt-1.text-muted',
            { class: classes.signatureHint },
            t('ai.signature-missing'),
          )
        : null,
      m('div', { class: classes.inputArea }, [
        m('textarea.form-control.fs-6', {
          placeholder: t(
            this.loading
              ? 'ai.chat-placeholder-loading'
              : this.support
                ? 'ai.support-placeholder'
                : 'ai.chat-placeholder',
          ),
          rows: 4,
          wrap: 'soft',
          style: { resize: 'none' },
          disabled: this.loading || this.clearing,
          value: this.draft,
          oninput: (event: Event) => {
            this.draft = (event.target as HTMLTextAreaElement).value
          },
          // Ctrl+Enter, on a Mac Cmd+Enter, sends; Enter alone starts a new line
          onkeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              this.sendDraft()
            }
          },
        }),
        m(
          'button.btn.btn-md.btn-light',
          {
            type: 'button',
            disabled: this.loading || this.clearing,
            onclick: () => this.sendDraft(),
          },
          t('send') + (this.loading ? '...' : ''),
        ),
      ]),
      m(
        '.d-flex.justify-content-start',
        m(
          'button.btn.btn-md.btn-light',
          {
            type: 'button',
            class: classes.chatClearButton,
            disabled: this.loading || this.clearing,
            onclick: () => this.clear(),
          },
          t('ai.chat-clear'),
        ),
      ),
    ])
  }

  // The closing words under a support letter: open to be written until there are some.
  private signatureField() {
    return m('details.px-2.pt-1', { class: classes.signatureHint, open: !this.signature }, [
      m('summary', t('ai.support-signature')),
      m('textarea.form-control', {
        rows: 3,
        class: classes.signatureField,
        placeholder: t('crea.signaturePlaceholder'),
        'aria-label': t('ai.support-signature'),
        value: supportSignature(adminStore.moderator?.gradidoID),
        // kept as it is typed, put under the letters once the field is left: open and shut follow
        // the signature, and must not shut the field under the first letter typed
        oninput: (event: Event) => {
          keepSupportSignature(
            adminStore.moderator?.gradidoID,
            (event.target as HTMLTextAreaElement).value,
          )
        },
        onblur: () => this.readSignature(),
      }),
      m('small.text-muted', t('crea.signatureHint')),
    ])
  }

  private message(message: ChatMessage, index: number) {
    const answered = message.role === 'assistant' && !message.errorCode
    const parts = this.support && answered ? letterParts(message.content) : null
    const text = message.errorCode
      ? t(chatErrorKey(message.errorCode))
      : withSignature(parts ? { ...message, content: parts.letter } : message, this.signature)
    return m(
      'div',
      {
        // by position: messages carry no id
        key: index,
        class: [classes.message, message.role, message.errorCode ? 'error' : ''].join(' '),
        oncreate: index >= this.standing ? slideIn : undefined,
      },
      m('.position-relative.inner-container', { class: classes.messageContent }, [
        m('span', parts ? openPlaces(text).map(letterWords) : text),
        answered
          ? m(
              'button.btn.btn-md.btn-light.phone-icon-btn',
              {
                type: 'button',
                class: classes.copyClipboardButton,
                title: t('copy-to-clipboard'),
                'aria-label': t('copy-to-clipboard'),
                onclick: () => this.copy(text),
              },
              m.trust(copyIcon),
            )
          : null,
      ]),
      parts && parts.hints.length > 0
        ? m('.text-start', { class: classes.hints, 'data-test': 'crea-hints' }, [
            m('strong', t('ai.hints')),
            m(
              'ul.mb-0',
              parts.hints.map((hint) => m('li', hint)),
            ),
          ])
        : null,
      answered
        ? m(
            'small.text-muted',
            { class: classes.cost, 'data-test': 'crea-cost' },
            message.costUsd === null ? t('ai.cost-unknown') : dollars(message.costUsd),
          )
        : null,
    )
  }
}
