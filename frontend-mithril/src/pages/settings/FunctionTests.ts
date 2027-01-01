// AI-GENERATED — not an architecture reference

import m from 'mithril'
import { RoleNames } from 'shared/browser'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { BusyButton } from '@/components/ui/BusyButton'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { firstCreation } from '@/data/Resource'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { startFirstCreationTest } from '@/graphql/firstCreation'
import { t } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'

// The server's quota of a month (1000 GDD at 100 GDD a run), for the words alone: what is left
// of it the server says.
const RUNS_PER_MONTH = 10

/**
 * Settings > function tests, for an admin where the server offers them: lets them meet the window
 * of the first creation again, at their next sign-in.
 */
export class FunctionTests implements m.ClassComponent {
  #starting = false
  #result?: 'started' | 'failed'

  oninit() {
    firstCreation.ensureLoaded(undefined, 0)
  }

  oncreate() {
    this.#leaveWhereNotOffered()
  }

  onupdate() {
    this.#leaveWhereNotOffered()
  }

  // The address is open to everybody: whether the server offers the tests is known only once it
  // answered. It refuses the tests themselves as well.
  #leaveWhereNotOffered() {
    const offered = firstCreation.value?.firstCreationStatus.functionTestsEnabled
    if (session.state.member?.role !== RoleNames.ADMIN || offered === false) {
      m.route.set('/settings', null, { replace: true })
    }
  }

  async #start(withBooking: boolean) {
    // the buttons lock with the next redraw: a click on the other before it starts nothing
    if (this.#starting) {
      return
    }
    this.#starting = true
    this.#result = undefined
    try {
      const answer = await request(
        startFirstCreationTest,
        { withBooking },
        booleanAnswer('startFirstCreationTest'),
      )
      this.#result = answer.success ? 'started' : 'failed'
    } finally {
      this.#starting = false
    }
  }

  view() {
    const status = firstCreation.value?.firstCreationStatus
    const left = status?.testRunsLeft ?? 0
    const isSigner = status?.isFirstCreationSigner === true
    // one test at a time: the server refuses a second one while the first starts
    const locked = isSigner || left === 0 || this.#starting
    return m(
      SettingsSection,
      { title: t('settings.menu.function-tests') },
      m(Placeholder, {
        type: PlaceholderType.Block,
        height: '20rem',
        waitFor: firstCreation,
        content: () => [
          m('.h5', t('settings.functionTests.firstCreation.title')),
          m('p.mt-3', t('settings.functionTests.firstCreation.intro')),
          m(
            'p.fw-bold',
            { 'data-test': 'function-tests-runs-left' },
            left > 0
              ? t('settings.functionTests.firstCreation.runsLeft', { left, total: RUNS_PER_MONTH })
              : t('settings.functionTests.firstCreation.noRunsLeft', { total: RUNS_PER_MONTH }),
          ),
          // nobody confirms a contribution of their own
          isSigner
            ? m(
                '.alert.alert-warning',
                { role: 'alert', 'data-test': 'function-tests-signer-hint' },
                t('settings.functionTests.firstCreation.signerHint'),
              )
            : undefined,
          m(
            '.d-grid.gap-2.mt-4',
            m(
              BusyButton,
              {
                class: 'btn-primary',
                disabled: locked,
                'data-test': 'function-tests-with-booking',
                onclick: () => this.#start(true),
              },
              t('settings.functionTests.firstCreation.withBooking'),
            ),
            m(
              BusyButton,
              {
                class: 'btn-secondary',
                disabled: locked,
                'data-test': 'function-tests-without-booking',
                onclick: () => this.#start(false),
              },
              t('settings.functionTests.firstCreation.withoutBooking'),
            ),
          ),
          m('p.small.text-muted.mt-3', t('settings.functionTests.firstCreation.unbookedHint')),
          m('p.small.text-muted', t('settings.functionTests.firstCreation.reloginHint')),
          this.#result === 'started'
            ? m(
                '.alert.alert-success',
                { role: 'alert', 'data-test': 'function-tests-started' },
                t('settings.functionTests.firstCreation.started'),
              )
            : undefined,
          this.#result === 'failed'
            ? m(
                '.alert.alert-danger',
                { role: 'alert', 'data-test': 'function-tests-failed' },
                t('settings.functionTests.firstCreation.failed'),
              )
            : undefined,
        ],
      }),
    )
  }
}
