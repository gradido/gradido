// AI-GENERATED — not an architecture reference

import CONFIG from '@frontend/config'
import m from 'mithril'
import { FIRST_CREATION_MAX_ENTRIES, FirstCreationStatus, MEMO_MAX_CHARS } from 'shared/browser'
import { repeatWhileVisible } from '@/browser/timer'
import { ProjectAccountConfirm } from '@/components/member/ProjectAccountConfirm'
import { BusyButton } from '@/components/ui/BusyButton'
import { Modal } from '@/components/ui/Modal'
import {
  FIRST_CREATION_CATEGORIES,
  FIRST_CREATION_CHECKS,
  type FirstCreationCategory,
  type FirstCreationCheck,
  FirstCreationDraft,
  type FirstCreationEntry,
  type FirstCreationStem,
} from '@/data/FirstCreation.logic'
import { balance, firstCreation } from '@/data/Resource'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { skipFirstCreation, submitFirstCreation } from '@/graphql/firstCreation'
import { n, t, tSlots } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'
import {
  type FirstCreation as FirstCreationState,
  firstCreationDraftSchema,
  submitFirstCreationSchema,
} from '@/schema/FirstCreation'
import { TabStore } from '@/store/TabStore'
import classes from './FirstCreation.module.css'

const COMMON_GOOD_URL = 'https://gradido.net/gemeinwohl-was-ist-das/'

// the community has decided: what the window shows stays
const SETTLED_STATES = [
  FirstCreationStatus.DONE,
  FirstCreationStatus.DONE_UNBOOKED,
  FirstCreationStatus.IN_REVIEW,
] as const
function isSettled(
  state: FirstCreationState['state'] | undefined,
): state is (typeof SETTLED_STATES)[number] {
  return SETTLED_STATES.some((settled) => settled === state)
}
// a creation whose request is not this window's: asked after every five seconds, two minutes long
const POLL_MS = 5000
const POLL_TIMES = 24
// the first ticks slowly, to be read; the rest quicker; then a pause before the message
const TICK_MS_SLOW = 2500
const TICK_MS_QUICK = 1000
const TICKS_SLOW = 3

// the texts by key: literal keys, so that a test finds every one in the texts
const CATEGORY_TEXTS: Record<FirstCreationCategory['key'], () => string> = {
  cannotThemselves: () => t('firstCreation.categories.cannotThemselves'),
  familyCare: () => t('firstCreation.categories.familyCare'),
  communityVolunteering: () => t('firstCreation.categories.communityVolunteering'),
  animalsNature: () => t('firstCreation.categories.animalsNature'),
  knowledgeCulture: () => t('firstCreation.categories.knowledgeCulture'),
  forChildren: () => t('firstCreation.categories.forChildren'),
}
const STEM_TEXTS: Record<FirstCreationStem, () => string> = {
  helpedSickPerson: () => t('firstCreation.catalog.helpedSickPerson'),
  helpedOldPerson: () => t('firstCreation.catalog.helpedOldPerson'),
  supportedDisabledPerson: () => t('firstCreation.catalog.supportedDisabledPerson'),
  accompaniedHardTime: () => t('firstCreation.catalog.accompaniedHardTime'),
  caredForChildren: () => t('firstCreation.catalog.caredForChildren'),
  lookedAfterGrandchildren: () => t('firstCreation.catalog.lookedAfterGrandchildren'),
  nursedRelative: () => t('firstCreation.catalog.nursedRelative'),
  supportedClub: () => t('firstCreation.catalog.supportedClub'),
  fireBrigadeRescue: () => t('firstCreation.catalog.fireBrigadeRescue'),
  helpedParish: () => t('firstCreation.catalog.helpedParish'),
  communityProject: () => t('firstCreation.catalog.communityProject'),
  helpedFellowStudents: () => t('firstCreation.catalog.helpedFellowStudents'),
  helpedNeighbourhood: () => t('firstCreation.catalog.helpedNeighbourhood'),
  animalShelter: () => t('firstCreation.catalog.animalShelter'),
  natureEnvironment: () => t('firstCreation.catalog.natureEnvironment'),
  sharedKnowledge: () => t('firstCreation.catalog.sharedKnowledge'),
  musicChoirCulture: () => t('firstCreation.catalog.musicChoirCulture'),
  helpedAtHome: () => t('firstCreation.catalog.helpedAtHome'),
  madeSomeoneHappy: () => t('firstCreation.catalog.madeSomeoneHappy'),
  lookedAfterOrTaught: () => t('firstCreation.catalog.lookedAfterOrTaught'),
  helpedElderlyPerson: () => t('firstCreation.catalog.helpedElderlyPerson'),
  animalsOrNature: () => t('firstCreation.catalog.animalsOrNature'),
}
const CHECK_TEXTS: Record<FirstCreationCheck, () => string> = {
  retiree: () => t('firstCreation.checks.retiree'),
  child: () => t('firstCreation.checks.child'),
}
const CHECK_HINTS: Record<FirstCreationCheck, () => string> = {
  retiree: () => t('firstCreation.checkHints.retiree'),
  child: () => t('firstCreation.checkHints.child'),
}

// what a screen of the window shows: its body, and the buttons at its foot
type Screen = { body: m.Children; footer?: m.Children }

const keptDraft = new TabStore('gradido-first-creation-draft', firstCreationDraftSchema)

// what the member signed in wrote before; nothing of another member's in the same tab
function keptDraftOf(gradidoID: string | undefined) {
  const kept = keptDraft.state
  return kept && kept.gradidoID === gradidoID ? kept : undefined
}

/**
 * What good has the member done already? They complete sentences or tick one, the community
 * reads them, and the first hundred Gradido are its thanks. Opened where the sign-in says so
 * (`firstCreationEligible`); what it shows besides the form it asks for as it comes.
 */
export class FirstCreation implements m.ClassComponent {
  #draft = new FirstCreationDraft(
    (stem) => `${STEM_TEXTS[stem]()} ${t('firstCreation.connector')} `,
    keptDraftOf(session.state.member?.gradidoID),
  )
  #unfolded = new Set<string>()
  #focusId?: number
  // the answer of the last submit, newer than the resource's until the resource is asked again
  #answer?: FirstCreationState
  #sending = false
  #failed = false
  #balanceShown = false
  // "nothing comes to mind": the question whether this is a project account, then its confirmation
  #projectStep?: 'ask' | 'confirm'
  #stopPolling?: () => void
  #revealed = 0
  #messageShown = false
  #tickTimer?: ReturnType<typeof setTimeout>
  #ticking = false

  get #status() {
    return this.#answer ?? firstCreation.value?.firstCreationStatus
  }

  get #screen() {
    if (this.#projectStep) {
      return this.#projectStep === 'confirm' ? 'projectConfirm' : 'projectAsk'
    }
    // the sign-in's word until the window's own answer is there
    const state = this.#status?.state ?? session.state.member?.firstCreationStatus
    if (this.#sending || state === FirstCreationStatus.SUBMITTED) {
      return 'waiting'
    }
    if (state === FirstCreationStatus.DONE || state === FirstCreationStatus.DONE_UNBOOKED) {
      return 'result'
    }
    return state === FirstCreationStatus.IN_REVIEW ? 'review' : 'form'
  }

  oninit() {
    firstCreation.ensureLoaded(undefined, 0).then(() => {
      this.#takeResource()
      // the sign-in's word is older: another device may have answered meanwhile
      if (!firstCreation.error && !firstCreation.value?.firstCreationStatus.eligible) {
        session.updateMember({ firstCreationEligible: false })
      }
    })
  }

  onremove() {
    this.#stopPolling?.()
    clearTimeout(this.#tickTimer)
  }

  oncreate() {
    this.#runTimers()
  }

  onupdate() {
    this.#runTimers()
    this.#keepDraft()
  }

  // what is written outlives the window and a reload of the tab, until it is sent
  #keepDraft() {
    const gradidoID = session.state.member?.gradidoID
    if (this.#screen !== 'form' || this.#sending || !gradidoID) {
      return
    }
    const { checks, entries } = this.#draft.kept
    keptDraft.set(checks.length || entries.length ? { gradidoID, checks, entries } : null)
  }

  // what runs by the clock, by the screen shown: the polling while waiting, the ticks on the result
  #runTimers() {
    const orphaned = this.#screen === 'waiting' && !this.#sending
    if (orphaned && !this.#stopPolling) {
      let left = POLL_TIMES
      this.#stopPolling = repeatWhileVisible(POLL_MS, () => {
        if (left-- <= 0) {
          this.#stopPolling?.()
          return
        }
        firstCreation.ensureLoaded(undefined, 0).then(() => this.#takeResource())
      })
    } else if (!orphaned && this.#stopPolling) {
      this.#stopPolling()
      this.#stopPolling = undefined
    }
    const result = this.#screen === 'result'
    if (result && !this.#ticking) {
      this.#ticking = true
      this.#tick()
    }
  }

  #tick() {
    const entries = this.#status?.entries ?? []
    if (this.#revealed >= entries.length) {
      this.#tickTimer = setTimeout(
        () => {
          this.#messageShown = true
          m.redraw()
        },
        entries.length > 0 ? TICK_MS_SLOW : 0,
      )
      return
    }
    this.#tickTimer = setTimeout(
      () => {
        this.#revealed += 1
        m.redraw()
        this.#tick()
      },
      this.#revealed < TICKS_SLOW ? TICK_MS_SLOW : TICK_MS_QUICK,
    )
  }

  // the resource's answer is the newest now; a settled state is kept with the member
  #takeResource() {
    if (firstCreation.error) {
      return
    }
    this.#answer = undefined
    this.#remember(this.#status)
  }

  #remember(status: FirstCreationState | undefined) {
    if (status && isSettled(status.state)) {
      session.updateMember({ firstCreationStatus: status.state })
    }
  }

  // decided, the window is over for good; else it waits for the next start
  #close() {
    if (isSettled(this.#status?.state)) {
      session.updateMember({ firstCreationEligible: false })
    } else {
      session.closeFirstLoginWindow('firstCreation')
    }
  }

  async #submit() {
    this.#failed = false
    this.#sending = true
    // whatever throws on the way: the window is not left locked in its waiting screen
    try {
      const answer = await request(
        submitFirstCreation,
        { entries: this.#draft.payload },
        submitFirstCreationSchema,
      )
      if (answer.success) {
        this.#answer = answer.value.submitFirstCreation
        this.#remember(this.#answer)
      } else {
        // the answer may be lost and the creation filed all the same
        await firstCreation.askAnew()
        this.#takeResource()
        const state = firstCreation.error ? undefined : this.#status?.state
        this.#failed = !isSettled(state) && state !== FirstCreationStatus.SUBMITTED
      }
      if (!this.#failed) {
        keptDraft.set(null)
      }
    } finally {
      this.#sending = false
    }
    if (this.#status?.state === FirstCreationStatus.DONE) {
      // the hundred in the box: the balance as it is now, shown once it came
      await balance.askAnew()
      this.#balanceShown = true
    }
  }

  async #later() {
    // a lost measurement is not worth holding the member in a window they want to leave
    await request(skipFirstCreation, {}, booleanAnswer('skipFirstCreation'))
    this.#close()
  }

  #open(stem: FirstCreationStem) {
    this.#focusId = this.#draft.open(stem)?.id
  }

  // the stem in the list: its beginning without the comma that leads into the member's words
  #stemRow(stem: FirstCreationStem) {
    const draft = this.#draft
    return m('.fc-stem', { key: stem }, [
      m(
        'button.fc-row',
        {
          type: 'button',
          'data-test': `first-creation-stem-${stem}`,
          onclick: () => this.#open(stem),
        },
        m('span.fc-dot'),
        m('span.fc-row-text', STEM_TEXTS[stem]().replace(/,\s*$/, '')),
      ),
      draft.entries.filter((entry) => entry.stem === stem).map((entry) => this.#entryBox(entry)),
    ])
  }

  #entryBox(entry: FirstCreationEntry) {
    const draft = this.#draft
    const focusIfNew = ({ dom }: m.VnodeDOM) => {
      if (this.#focusId === entry.id) {
        this.#focusId = undefined
        ;(dom as HTMLTextAreaElement).focus()
      }
    }
    return m('.fc-edit', { key: entry.id, 'data-test': `first-creation-entry-${entry.stem}` }, [
      m('textarea.form-control', {
        value: entry.text,
        rows: 2,
        maxlength: MEMO_MAX_CHARS,
        placeholder: t('firstCreation.placeholder'),
        'data-test': `first-creation-text-${entry.id}`,
        oninput: (event: InputEvent & { target: HTMLTextAreaElement }) => {
          entry.text = event.target.value
        },
        oncreate: focusIfNew,
        onupdate: focusIfNew,
      }),
      draft.isTooShort(entry)
        ? m(
            'p.fc-too-short',
            { 'data-test': `first-creation-short-${entry.id}` },
            t('firstCreation.tooShort'),
          )
        : null,
      m('.fc-edit-foot', [
        m(
          'button.fc-link',
          {
            type: 'button',
            'data-test': `first-creation-remove-${entry.id}`,
            onclick: () => draft.remove(entry.id),
          },
          t('firstCreation.remove'),
        ),
        draft.full
          ? null
          : m(
              'button.fc-link.fc-again',
              {
                type: 'button',
                'data-test': `first-creation-again-${entry.stem}`,
                onclick: () => this.#open(entry.stem),
              },
              t('firstCreation.again'),
            ),
      ]),
    ])
  }

  #category(category: FirstCreationCategory) {
    const unfolded = this.#unfolded.has(category.key)
    const visible = this.#draft.visibleStems(category, unfolded)
    const hidden = category.stems.length - visible.length
    return m('.fc-category', { key: category.key }, [
      m('p.fc-category-title', CATEGORY_TEXTS[category.key]()),
      visible.map((stem) => this.#stemRow(stem)),
      hidden > 0 || unfolded
        ? m(
            'button.fc-link.fc-more',
            {
              type: 'button',
              'data-test': `first-creation-more-${category.key}`,
              onclick: () => {
                if (unfolded) {
                  this.#unfolded.delete(category.key)
                } else {
                  this.#unfolded.add(category.key)
                }
              },
            },
            unfolded ? t('firstCreation.showLess') : t('firstCreation.showMore', { count: hidden }),
          )
        : null,
    ])
  }

  #formScreen(): Screen {
    const draft = this.#draft
    const name = (session.state.member?.firstName ?? '').trim()
    const body = m('.fc.px-2.pt-3', { class: classes.fc, 'data-test': 'first-creation-form' }, [
      m(
        'p.fc-welcome',
        { 'data-test': 'first-creation-welcome' },
        name ? t('firstCreation.welcome', { name }) : t('firstCreation.welcomeAnonymous'),
      ),
      m('p.fc-intro', { 'data-test': 'first-creation-intro' }, t('firstCreation.intro')),
      m('p.h5.mb-2.mt-3', t('firstCreation.question')),
      m('p.text-muted.mb-3', t('firstCreation.subtitle')),
      FIRST_CREATION_CHECKS.map((check) => {
        const on = draft.checks.includes(check)
        return m(
          'button.fc-check',
          {
            key: check,
            type: 'button',
            class: on ? 'fc-on' : '',
            'aria-pressed': String(on),
            'data-test': `first-creation-check-${check}`,
            onclick: () => draft.toggleCheck(check),
          },
          m('span.fc-box', on ? '✓' : ''),
          m('span.fc-check-text', CHECK_TEXTS[check]()),
          m('span.fc-check-hint', CHECK_HINTS[check]()),
        )
      }),
      FIRST_CREATION_CATEGORIES.map((category) => this.#category(category)),
      draft.full
        ? m(
            'p.fc-note',
            { 'data-test': 'first-creation-max' },
            t('firstCreation.maxEntries', { max: FIRST_CREATION_MAX_ENTRIES }),
          )
        : null,
      this.#failed
        ? m(
            'p.fc-note.text-danger',
            { 'data-test': 'first-creation-failed' },
            t('firstCreation.failed'),
          )
        : null,
    ])
    const footer = [
      m(
        BusyButton,
        {
          class: 'btn-secondary',
          'data-test': 'first-creation-nothing',
          onclick: () => {
            if (!this.#status?.skippedBefore) {
              this.#projectStep = 'ask'
              return
            }
            return this.#later()
          },
        },
        t('firstCreation.nothing'),
      ),
      m(
        'span.fc-count',
        { class: classes['fc-foot'], 'data-test': 'first-creation-count' },
        t('firstCreation.entries', {}, draft.count),
      ),
      m(
        BusyButton,
        {
          class: 'btn-gradido',
          disabled: !draft.canSave,
          'data-test': 'first-creation-save',
          onclick: () => this.#submit(),
        },
        t('form.save'),
      ),
    ]
    return { body, footer }
  }

  #waitingScreen(): Screen {
    const done = this.#status?.entries ?? []
    const lines =
      done.length > 0
        ? done.map((entry) => entry.memo)
        : [
            ...this.#draft.checks.map((check) => CHECK_TEXTS[check]()),
            ...this.#draft.written.map((entry) => entry.text.trim()),
          ]
    const body = m('.fc.px-2.pt-3', { class: classes.fc, 'data-test': 'first-creation-waiting' }, [
      m('p.h5.mb-2', t('firstCreation.waiting')),
      m('p.text-muted.mb-4', t('firstCreation.waitingHint')),
      lines.map((line, index) =>
        m('.fc-line', [
          m('span.fc-circle.fc-circle-open'),
          m('span', { 'data-test': `first-creation-pending-${index}` }, line),
        ]),
      ),
    ])
    // while the request runs the window stays; a creation that runs on can wait without it
    return {
      body,
      footer: this.#sending ? undefined : this.#toAccount('first-creation-waiting-close'),
    }
  }

  #projectAskScreen(): Screen {
    const body = m(
      '.fc.px-2.pt-3',
      { class: classes.fc, 'data-test': 'first-creation-project-ask' },
      [
        m('p.h5.mb-2', t('firstCreation.projectAsk.title')),
        m('p', t('firstCreation.projectAsk.text')),
      ],
    )
    const footer = [
      m(
        'button.fc-link',
        {
          type: 'button',
          class: classes['fc-foot'],
          'data-test': 'first-creation-project-account',
          onclick: () => {
            this.#projectStep = 'confirm'
          },
        },
        t('firstCreation.projectAsk.project'),
      ),
      m(
        BusyButton,
        {
          class: 'btn-secondary',
          'data-test': 'first-creation-later',
          onclick: () => this.#later(),
        },
        t('firstCreation.projectAsk.later'),
      ),
    ]
    return { body, footer }
  }

  // its buttons are its own; declared, the window goes with `firstCreationEligible`
  #projectConfirmScreen(): Screen {
    return {
      body: m(
        '.fc',
        { class: classes.fc, 'data-test': 'first-creation-project-confirm' },
        m(ProjectAccountConfirm, {
          oncancel: () => {
            this.#projectStep = 'ask'
          },
          ondeclared: () => keptDraft.set(null),
        }),
      ),
    }
  }

  #resultScreen(): Screen {
    const status = this.#status
    const unbooked = status?.state === FirstCreationStatus.DONE_UNBOOKED
    const amount = balance.value?.balance
    const body = m('.fc.px-2.pt-3', { class: classes.fc, 'data-test': 'first-creation-result' }, [
      (status?.entries ?? []).map((entry, index) => {
        const ticked = index < this.#revealed
        return m('.fc-line', [
          m(
            'span.fc-circle',
            {
              class: ticked ? 'fc-circle-done' : 'fc-circle-open',
              'data-test': ticked ? 'first-creation-tick' : 'first-creation-tick-pending',
            },
            ticked ? '✓' : '',
          ),
          m('span', entry.memo),
        ])
      }),
      this.#messageShown
        ? m('div', { 'data-test': 'first-creation-message-block' }, [
            m('p.fc-message', { 'data-test': 'first-creation-message' }, status?.message ?? ''),
            m(
              'p.fc-signature',
              { 'data-test': 'first-creation-signature' },
              `${t('firstCreation.confirmedFor', { community: CONFIG.COMMUNITY_NAME })} · ${t('firstCreation.alsoFound')}`,
            ),
            unbooked
              ? m(
                  '.fc-note',
                  { 'data-test': 'first-creation-unbooked' },
                  t('firstCreation.unbooked'),
                )
              : null,
            m('p.fc-why-title', t('firstCreation.whyHundredTitle')),
            m('p.fc-why', t('firstCreation.whyHundred')),
            m(
              'p.fc-why',
              tSlots('firstCreation.whyMore', {
                link: m(
                  'a',
                  {
                    href: COMMON_GOOD_URL,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    'data-test': 'first-creation-why-more-link',
                  },
                  t('firstCreation.whyMoreLink'),
                ),
              }),
            ),
            m(
              'p.fc-why',
              { 'data-test': 'first-creation-why-confirmed' },
              t('firstCreation.whyConfirmed'),
            ),
            !unbooked && this.#balanceShown && amount !== undefined
              ? m('.fc-balance', { 'data-test': 'first-creation-balance' }, [
                  m('span.fc-balance-label', t('firstCreation.balance')),
                  m('span.fc-balance-amount', `${n(Number(amount), 'decimal')} GDD`),
                ])
              : null,
          ])
        : null,
    ])
    // the buttons come with the message, once the ticks are through
    const footer = this.#messageShown
      ? [
          this.#toAccount('first-creation-to-account'),
          m(
            'button.btn.btn-gradido',
            {
              type: 'button',
              'data-test': 'first-creation-thank',
              onclick: () => {
                this.#close()
                const referrer = status?.referrerAlias
                m.route.set(
                  referrer
                    ? `/send/${encodeURIComponent(CONFIG.COMMUNITY_NAME)}/${encodeURIComponent(referrer)}`
                    : '/send',
                )
              },
            },
            t('firstCreation.thankSomeone'),
          ),
        ]
      : undefined
    return { body, footer }
  }

  #reviewScreen(): Screen {
    const status = this.#status
    const body = m('.fc.px-2.pt-3', { class: classes.fc, 'data-test': 'first-creation-review' }, [
      (status?.entries ?? []).map((entry) =>
        m('.fc-line', [m('span.fc-circle.fc-circle-open'), m('span', entry.memo)]),
      ),
      m(
        'p.fc-message',
        { 'data-test': 'first-creation-review-message' },
        status?.message || t('firstCreation.review'),
      ),
    ])
    return { body, footer: this.#toAccount('first-creation-to-account') }
  }

  #toAccount(dataTest: string) {
    return m(
      'button.btn.btn-secondary',
      { type: 'button', 'data-test': dataTest, onclick: () => this.#close() },
      t('firstCreation.toAccount'),
    )
  }

  #shown(): Screen {
    switch (this.#screen) {
      case 'form':
        return this.#formScreen()
      case 'waiting':
        return this.#waitingScreen()
      case 'projectAsk':
        return this.#projectAskScreen()
      case 'projectConfirm':
        return this.#projectConfirmScreen()
      case 'result':
        return this.#resultScreen()
      default:
        return this.#reviewScreen()
    }
  }

  view() {
    const { body, footer } = this.#shown()
    return m(
      Modal,
      {
        id: 'modal-first-creation',
        label: t('firstCreation.question'),
        centered: true,
        scrollable: true,
        size: 'lg',
        fullscreen: 'md',
        noCloseBeside: this.#sending,
        noCloseOnEscape: this.#sending,
        onclose: () => {
          if (!this.#sending) {
            this.#close()
          }
        },
        'data-test': 'first-creation',
        footer,
      },
      body,
    )
  }
}
