import { afterEach, beforeAll, describe, expect, it, jest, mock } from 'bun:test'
import { GradidoUnit, Uuid } from 'shared'
import { getLogger } from '../../../config-schema/test/testSetup.bun'
import { CONFIG } from '../config'
import { LOG4JS_BASE_CATEGORY_NAME } from '../config/const'
import * as sendEmailTranslatedApi from './sendEmailTranslated'
import {
  sendAccountActivationEmail,
  sendAccountMultiRegistrationEmail,
  sendAddedContributionMessageEmail,
  sendAddedSupportTicketMessageEmail,
  sendAssistedRegistrationConfirmEmail,
  sendContributionChangedByModeratorEmail,
  sendContributionConfirmedEmail,
  sendContributionDeletedEmail,
  sendContributionDeniedEmail,
  sendCreationRightRequestSupportEmail,
  sendCustomEmail,
  sendEmailChangeSupportEmail,
  sendNewSupportTicketEmail,
  sendResetPasswordEmail,
  sendThankYouCardPaidEmail,
  sendTransactionLinkRedeemedEmail,
  sendTransactionReactionReceivedEmail,
  sendTransactionReceivedEmail,
} from './sendEmailVariants'

const testMailServerHost = 'localhost'
const testMailServerPort = 1025
const testMailTLS = false

CONFIG.EMAIL = true
CONFIG.EMAIL_SENDER = 'info@gradido.net'
CONFIG.EMAIL_SMTP_HOST = testMailServerHost
CONFIG.EMAIL_SMTP_PORT = testMailServerPort
CONFIG.EMAIL_TLS = testMailTLS
CONFIG.EMAIL_TEST_MODUS = false

mock.module('nodemailer', () => {
  return {
    __esModule: true,
    createTransport: jest.fn(() => {
      return {
        sendMail: () => {
          return {
            messageId: 'message',
          }
        },
      }
    }),
  }
})

const sendEmailTranslatedSpy = jest.spyOn(sendEmailTranslatedApi, 'sendEmailTranslated')

describe('sendEmailVariants', () => {
  let result: any
  const contributionFrontendLink =
    'https://gradido.net/contributions/own-contributions/1#contributionListItem-1'

  afterEach(() => {
    sendEmailTranslatedSpy.mockClear()
  })

  describe('sendAddedContributionMessageEmail', () => {
    beforeAll(async () => {
      result = await sendAddedContributionMessageEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        senderAlias: 'bibi',
        contributionMemo: 'My contribution.',
        contributionFrontendLink,
        message: 'My message.',
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'addedContributionMessage',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            senderAlias: 'bibi',
            contributionMemo: 'My contribution.',
            contributionFrontendLink,
            message: 'My message.',
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Message about your common good contribution',
            html: expect.any(String),
            text: expect.stringContaining('MESSAGE ABOUT YOUR COMMON GOOD CONTRIBUTION'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })

      /**
       * ⛔ Measured at the RENDERED mail, not at the locals handed to the renderer. The
       * locals only prove the switch travels; whether the template branches on it is a
       * question about pug, and only the html can answer it.
       *
       * Why it exists: this mail is right at the moment it is sent and wrong at the moment
       * it is read whenever the contribution is confirmed straight after the comment — a
       * first creation does exactly that (Bernd, 06.09.). The button then leads to a door
       * that does not open.
       */
      it('offers the reply button, and the heading that promises it', () => {
        const html = result.originalMessage.html
        expect(html).toContain('Read and reply to message')
        expect(html).toContain('You can reply directly at your contribution.')
        expect(html).toContain(contributionFrontendLink)
        expect(html).not.toContain('This contribution is complete')
      })
    })

    describe('for a contribution that is about to be closed', () => {
      let closed: any

      beforeAll(async () => {
        closed = await sendAddedContributionMessageEmail({
          firstName: 'Peter',
          lastName: 'Lustig',
          email: 'peter@lustig.de',
          language: 'en',
          senderAlias: 'bibi',
          contributionMemo: 'My contribution.',
          contributionFrontendLink,
          message: 'My message.',
          answerable: false,
        })
      })

      it('takes the button and both promises out, and says why', () => {
        const html = closed.originalMessage.html
        expect(html).toContain('This contribution is complete')
        expect(html).not.toContain('You can reply directly at your contribution.')
        // ⛔ The heading promises answering too, and it is the same promise.
        expect(html).not.toContain('Read and reply to message')
        expect(html).toContain('Read message')
        // The link to the thread goes with the button: nothing left to press.
        expect(html).not.toContain(contributionFrontendLink)
        // What the mail is FOR is untouched — the message itself still stands in it.
        expect(html).toContain('My message.')
      })
    })
  })

  describe('sendAddedSupportTicketMessageEmail', () => {
    beforeAll(async () => {
      result = await sendAddedSupportTicketMessageEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        moderatorAlias: 'bibi',
        supportTicketNumber: 7,
        message: 'My answer.',
        hasImage: false,
        closed: false,
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: '"Peter Lustig" <peter@lustig.de>',
          },
          template: 'addedSupportTicketMessage',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            moderatorAlias: 'bibi',
            supportTicketNumber: 7,
            message: 'My answer.',
            closed: false,
            communityURL: CONFIG.COMMUNITY_URL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: '"Peter Lustig" <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Reply to your support request',
            html: expect.any(String),
            text: expect.stringContaining('REPLY TO YOUR SUPPORT REQUEST'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  describe('sendNewSupportTicketEmail', () => {
    beforeAll(async () => {
      result = await sendNewSupportTicketEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        actorAlias: 'bibi',
        supportTicketNumber: 7,
        groupName: 'Garden',
        reassigned: false,
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: '"Peter Lustig" <peter@lustig.de>',
          },
          template: 'newSupportTicket',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            actorAlias: 'bibi',
            supportTicketNumber: 7,
            groupName: 'Garden',
            reassigned: false,
            communityURL: CONFIG.COMMUNITY_URL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: '"Peter Lustig" <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'New support request',
            html: expect.any(String),
            text: expect.stringContaining('NEW SUPPORT REQUEST'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  describe('sendAccountActivationEmail', () => {
    beforeAll(async () => {
      result = await sendAccountActivationEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        activationLink: 'http://localhost/checkEmail/6627633878930542284',
        timeDurationObject: { hours: 23, minutes: 30 },
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'accountActivation',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            activationLink: 'http://localhost/checkEmail/6627633878930542284',
            timeDurationObject: { hours: 23, minutes: 30 },
            resendLink: CONFIG.EMAIL_LINK_FORGOTPASSWORD,
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
            communityURL: CONFIG.COMMUNITY_URL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Email Verification',
            html: expect.any(String),
            text: expect.stringContaining('EMAIL VERIFICATION'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  describe('sendAccountMultiRegistrationEmail', () => {
    beforeAll(async () => {
      result = await sendAccountMultiRegistrationEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'accountMultiRegistration',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            resendLink: CONFIG.EMAIL_LINK_FORGOTPASSWORD,
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
            communityURL: CONFIG.COMMUNITY_URL,
          }),
        })
      })

      describe('result', () => {
        it('is the expected object', () => {
          // bun testrunner bug, toMatchObject mess with 'result'
          const resultClone = JSON.parse(JSON.stringify(result))
          expect(resultClone).toMatchObject({
            originalMessage: expect.objectContaining({
              to: 'Peter Lustig <peter@lustig.de>',
              from: 'Gradido <info@gradido.net>',
              attachments: expect.any(Array),
              subject: 'Try To Register Again With Your Email',
              html: expect.any(String),
              text: expect.stringContaining('TRY TO REGISTER AGAIN WITH YOUR EMAIL'),
            }),
          })
        })

        it('has the correct html as snapshot', () => {
          expect(result.originalMessage.html).toMatchSnapshot()
        })
      })
    })
  })

  describe('sendAssistedRegistrationConfirmEmail', () => {
    beforeAll(async () => {
      result = await sendAssistedRegistrationConfirmEmail({
        firstName: 'Guest',
        lastName: 'Person',
        email: 'guest@example.org',
        language: 'en',
        confirmLink: 'http://localhost/confirm-email/9876543210',
        timeDurationObject: { hours: 24, minutes: 0 },
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Guest Person <guest@example.org>',
          },
          template: 'assistedRegistrationConfirm',
          locals: expect.objectContaining({
            firstName: 'Guest',
            lastName: 'Person',
            language: 'en',
            confirmLink: 'http://localhost/confirm-email/9876543210',
          }),
        })
      })

      describe('result', () => {
        it('is the expected object', () => {
          const resultClone = JSON.parse(JSON.stringify(result))
          expect(resultClone).toMatchObject({
            originalMessage: expect.objectContaining({
              to: 'Guest Person <guest@example.org>',
              from: 'Gradido <info@gradido.net>',
              subject: 'Confirm your e-mail address',
              html: expect.any(String),
            }),
          })
        })

        // Confirm-only: the mail must carry ITS link — and no password page at all.
        // forgot-password also guards the requestNewLink include staying out: its
        // button led there, and that page flips the opt-in row to RESET, disarming
        // this very confirm link.
        it('carries the confirm link and no password page link', () => {
          expect(result.originalMessage.html).toContain('http://localhost/confirm-email/9876543210')
          expect(result.originalMessage.html).not.toContain('reset-password')
          expect(result.originalMessage.html).not.toContain('forgot-password')
        })

        // The general validity lines end in "you can have a new link sent to you here", and
        // "here" is the requestNewLink button this mail leaves out. Its own lines send the
        // guest to sign in, where the reminder modal offers the resend.
        it('sends the guest to sign in rather than to a "here" it does not have', () => {
          expect(result.originalMessage.html).toContain('The link has a validity of 24 hours.')
          expect(result.originalMessage.html).toContain(
            'If the validity of the link has already expired, sign in and have a new mail sent to you.',
          )
          expect(result.originalMessage.html).not.toContain('sent to you here')
        })
      })
    })

    // A validity that is not whole hours takes the template's other branch.
    it('sends the guest to sign in with a validity in hours and minutes as well', async () => {
      const withMinutes: any = await sendAssistedRegistrationConfirmEmail({
        firstName: 'Guest',
        lastName: 'Person',
        email: 'guest@example.org',
        language: 'en',
        confirmLink: 'http://localhost/confirm-email/9876543210',
        timeDurationObject: { hours: 23, minutes: 30 },
      })
      expect(withMinutes.originalMessage.html).toContain(
        'The link has a validity of 23 hours and 30 minutes.',
      )
      expect(withMinutes.originalMessage.html).toContain(
        'If the validity of the link has already expired, sign in and have a new mail sent to you.',
      )
      expect(withMinutes.originalMessage.html).not.toContain('sent to you here')
    })
  })

  describe('sendEmailChangeSupportEmail', () => {
    // Substance assertions rather than snapshots, for the same reason as above: these
    // tests only run in the CI. The markers are phrases from en.json, so they couple
    // the template branch to the locale text instead of echoing the test's own input.
    const supportData = {
      firstName: 'Guest',
      lastName: 'Person',
      email: 'support@gradido.net',
      language: 'en',
      alias: 'guest',
      oldEmail: 'typo@example.org',
      newEmail: 'real@example.org',
      gdtEmail: 'real@example.org',
    }

    it('asks to merge on a normal change', async () => {
      const normal: any = await sendEmailChangeSupportEmail({
        ...supportData,
        gdtEmail: 'anchor@example.org',
        takeBack: false,
        typoCorrection: false,
      })
      expect(normal.originalMessage.html).toContain('merge the new address')
    })

    it('on an EM-013 typo correction says nothing is to merge — Klick-Tipp only needs the new address', async () => {
      const typo: any = await sendEmailChangeSupportEmail({
        ...supportData,
        takeBack: false,
        typoCorrection: true,
      })
      expect(typo.originalMessage.html).toContain('never confirmed')
      expect(typo.originalMessage.html).not.toContain('merge the new address')
    })

    it('keeps the take-back wording for a change back to an earlier address', async () => {
      const back: any = await sendEmailChangeSupportEmail({
        ...supportData,
        takeBack: true,
        typoCorrection: false,
      })
      expect(back.originalMessage.html).toContain('change back to an earlier address')
      expect(back.originalMessage.html).not.toContain('merge the new address')
    })
  })

  describe('sendCreationRightRequestSupportEmail', () => {
    // Substance assertions, same reason as the support mail above: CI only, so a snapshot
    // could never be written here. The markers are phrases from en.json.
    const requestData = {
      firstName: 'Pizzeria',
      lastName: 'Napoli',
      email: 'support@gradido.net',
      language: 'en',
      alias: 'napoli',
      gradidoId: '11111111-2222-4333-4444-55555555',
      memberEmail: 'napoli@example.org',
      requestedAt: new Date('2026-09-06T14:00:00.000Z'),
    }

    it('names the account, its address and both moments where the holder declared it', async () => {
      const mail: any = await sendCreationRightRequestSupportEmail({
        ...requestData,
        declaredAt: new Date('2026-09-01T09:30:00.000Z'),
      })
      expect(sendEmailTranslatedSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          receiver: { to: 'support@gradido.net' },
          template: 'creationRightRequestSupport',
        }),
      )
      const html = mail.originalMessage.html
      expect(html).toContain('asks for the creation right back')
      expect(html).toContain('napoli')
      expect(html).toContain('11111111-2222-4333-4444-55555555')
      expect(html).toContain('napoli@example.org')
      expect(html).toContain('2026-09-01T09:30:00.000Z')
      expect(html).toContain('2026-09-06T14:00:00.000Z')
      expect(html).toContain('switch &quot;May create&quot; on')
      expect(html).not.toContain('switched off by an administrator')
    })

    it('says so where an administrator switched creation off instead', async () => {
      const mail: any = await sendCreationRightRequestSupportEmail({
        ...requestData,
        declaredAt: null,
      })
      const html = mail.originalMessage.html
      expect(html).toContain('switched off by an administrator')
      expect(html).not.toContain('Declared a project account by its holder')
    })
  })

  describe('sendContributionConfirmedEmail', () => {
    beforeAll(async () => {
      result = await sendContributionConfirmedEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        senderAlias: 'bibi',
        contributionMemo: 'My contribution.',
        contributionAmount: GradidoUnit.fromNumber(23.54),
        contributionFrontendLink,
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'contributionConfirmed',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            senderAlias: 'bibi',
            contributionMemo: 'My contribution.',
            contributionAmount: '23.54',
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
            contributionFrontendLink,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Your contribution to the common good was confirmed',
            html: expect.any(String),
            text: expect.stringContaining('YOUR CONTRIBUTION TO THE COMMON GOOD WAS CONFIRMED'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  describe('sendContributionChangedByModeratorEmail', () => {
    beforeAll(async () => {
      result = await sendContributionChangedByModeratorEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        senderAlias: 'bibi',
        contributionMemo: 'My contribution.',
        contributionMemoUpdated: 'This is a better contribution memo.',
        contributionFrontendLink,
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'contributionChangedByModerator',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            senderAlias: 'bibi',
            contributionMemo: 'My contribution.',
            contributionMemoUpdated: 'This is a better contribution memo.',
            contributionFrontendLink,
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Your common good contribution has been changed',
            html: expect.any(String),
            text: expect.stringContaining('YOUR COMMON GOOD CONTRIBUTION HAS BEEN CHANGED'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  describe('sendContributionDeniedEmail', () => {
    beforeAll(async () => {
      result = await sendContributionDeniedEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        senderAlias: 'bibi',
        contributionMemo: 'My contribution.',
        contributionFrontendLink,
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'contributionDenied',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            senderAlias: 'bibi',
            contributionMemo: 'My contribution.',
            contributionFrontendLink,
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
          }),
        })
      })
    })

    describe('result', () => {
      it('has expected result', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Your common good contribution was rejected',
            html: expect.any(String),
            text: expect.stringContaining('YOUR COMMON GOOD CONTRIBUTION WAS REJECTED'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  describe('sendContributionDeletedEmail', () => {
    beforeAll(async () => {
      result = await sendContributionDeletedEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        senderAlias: 'bibi',
        contributionMemo: 'My contribution.',
        contributionFrontendLink,
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'contributionDeleted',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            senderAlias: 'bibi',
            contributionMemo: 'My contribution.',
            contributionFrontendLink,
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Your common good contribution was deleted',
            html: expect.any(String),
            text: expect.stringContaining('YOUR COMMON GOOD CONTRIBUTION WAS DELETED'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  describe('sendResetPasswordEmail', () => {
    beforeAll(async () => {
      result = await sendResetPasswordEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        resetLink: 'http://localhost/reset-password/3762660021544901417',
        timeDurationObject: { hours: 23, minutes: 30 },
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'resetPassword',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            resetLink: 'http://localhost/reset-password/3762660021544901417',
            timeDurationObject: { hours: 23, minutes: 30 },
            resendLink: CONFIG.EMAIL_LINK_FORGOTPASSWORD,
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
            communityURL: CONFIG.COMMUNITY_URL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Reset password',
            html: expect.any(String),
            text: expect.stringContaining('RESET PASSWORD'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  describe('sendTransactionLinkRedeemedEmail', () => {
    beforeAll(async () => {
      result = await sendTransactionLinkRedeemedEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        senderAlias: 'bibi',
        senderCommunity: 'Bloxberg',
        transactionMemo: 'You deserve it! 🙏🏼',
        transactionAmount: GradidoUnit.fromNumber(17.65),
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'transactionLinkRedeemed',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            senderAlias: 'bibi',
            senderCommunity: 'Bloxberg',
            transactionMemo: 'You deserve it! 🙏🏼',
            transactionAmount: '17.65',
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
            communityURL: CONFIG.COMMUNITY_URL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'bibi has accepted your thank-you',
            html: expect.any(String),
            text: expect.stringContaining('BIBI HAS ACCEPTED YOUR THANK-YOU'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })

      it('says nothing about a new member', () => {
        expect(result.originalMessage.html).not.toContain('new to Gradido')
      })

      // Nobody was named by the two uuids: there is no conversation the mail could lead to.
      it('has no button to a conversation', () => {
        expect(result.originalMessage.html).not.toContain('/contacts?')
        // The class as an element carries it: the stylesheet in the mail's head names it too.
        expect(result.originalMessage.html).not.toContain('class="button-5"')
      })
    })
  })

  // The mail with everything it can carry: the person is new, and is named by the two uuids.
  // What is asserted about it beyond the snapshot stands in sendEmailVariants.linkRedeemed.test.ts.
  describe('sendTransactionLinkRedeemedEmail with a newly registered member', () => {
    beforeAll(async () => {
      result = await sendTransactionLinkRedeemedEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        senderAlias: 'bibi',
        senderCommunity: 'Bloxberg',
        senderUuid: Uuid.parse('3f9a1e2c-1111-4a2b-9c3d-000000000001'),
        senderCommunityUuid: Uuid.parse('aaaa1111-2222-4333-8444-555566667777'),
        transactionMemo: 'You deserve it! 🙏🏼',
        transactionAmount: GradidoUnit.fromNumber(17.65),
        newMember: true,
      })
    })

    describe('result', () => {
      it('says the arrival in the same sentence, with nothing glued on', () => {
        expect(result.originalMessage.html).toContain(
          '<p>bibi (Bloxberg) has just accepted your thank-you — and is new to Gradido. How lovely that you showed it.</p>',
        )
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })
  })

  // The mail with everything it can carry: the memo, and the recipient named by the two uuids.
  // What is asserted about it beyond the snapshot stands in
  // sendEmailVariants.reactionReceived.test.ts.
  describe('sendTransactionReactionReceivedEmail', () => {
    beforeAll(async () => {
      result = await sendTransactionReactionReceivedEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        recipientAlias: 'bibi',
        recipientCommunity: 'Bloxberg',
        emoji: '🙏',
        recipientUuid: Uuid.parse('3f9a1e2c-1111-4a2b-9c3d-000000000001'),
        recipientCommunityUuid: Uuid.parse('aaaa1111-2222-4333-8444-555566667777'),
        transactionMemo: 'You deserve it! 🙏🏼',
        transactionAmount: GradidoUnit.fromNumber(17.65),
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'transactionReactionReceived',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            recipientAlias: 'bibi',
            recipientCommunity: 'Bloxberg',
            emoji: '🙏',
            recipientUuid: Uuid.parse('3f9a1e2c-1111-4a2b-9c3d-000000000001'),
            recipientCommunityUuid: Uuid.parse('aaaa1111-2222-4333-8444-555566667777'),
            transactionMemo: 'You deserve it! 🙏🏼',
            transactionAmount: '17.65',
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
            communityURL: CONFIG.COMMUNITY_URL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'Your thank-you has arrived',
            html: expect.any(String),
            text: expect.stringContaining('YOUR THANK-YOU HAS ARRIVED'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })

      it('says who was glad, with the emoji, and leads into the conversation with them', () => {
        const html: string = result.originalMessage.html
        expect(html).toContain('<p>bibi (Bloxberg) was happy about your thank-you:</p>')
        expect(html).toContain('>🙏</p>')
        expect(html).toMatch(
          /<h2[^>]*>Your thank-you to <span class="alias"[^>]*>bibi<\/span>\s*<\/h2>/,
        )
        expect(html).toContain(
          `${CONFIG.COMMUNITY_URL}/contacts?with=3f9a1e2c-1111-4a2b-9c3d-000000000001&amp;community=aaaa1111-2222-4333-8444-555566667777`,
        )
        expect(html).not.toContain('/send/')
      })
    })
  })

  describe('sendTransactionReceivedEmail', () => {
    beforeAll(async () => {
      result = await sendTransactionReceivedEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        memo: 'Du bist schon lustiger ;)',
        senderAlias: 'bibi',
        senderUuid: Uuid.parse('3f9a1e2c-1111-4a2b-9c3d-000000000001'),
        senderCommunityUuid: Uuid.parse('aaaa1111-2222-4333-8444-555566667777'),
        transactionAmount: GradidoUnit.fromNumber(37.4),
      })
    })

    describe('calls "sendEmailTranslated"', () => {
      it('with expected parameters', () => {
        expect(sendEmailTranslatedSpy).toBeCalledWith({
          receiver: {
            to: 'Peter Lustig <peter@lustig.de>',
          },
          template: 'transactionReceived',
          locals: expect.objectContaining({
            firstName: 'Peter',
            lastName: 'Lustig',
            language: 'en',
            memo: 'Du bist schon lustiger ;)',
            senderAlias: 'bibi',
            senderUuid: Uuid.parse('3f9a1e2c-1111-4a2b-9c3d-000000000001'),
            senderCommunityUuid: Uuid.parse('aaaa1111-2222-4333-8444-555566667777'),
            transactionAmount: '37.40',
            supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
            communityURL: CONFIG.COMMUNITY_URL,
          }),
        })
      })
    })

    describe('result', () => {
      it('is the expected object', () => {
        // bun testrunner bug, toMatchObject mess with 'result'
        const resultClone = JSON.parse(JSON.stringify(result))
        expect(resultClone).toMatchObject({
          originalMessage: expect.objectContaining({
            to: 'Peter Lustig <peter@lustig.de>',
            from: 'Gradido <info@gradido.net>',
            attachments: expect.any(Array),
            subject: 'bibi has sent you 37.40 Gradido',
            html: expect.any(String),
            text: expect.stringContaining('BIBI HAS SENT YOU 37.40 GRADIDO'),
          }),
        })
      })

      it('has the correct html as snapshot', () => {
        expect(result.originalMessage.html).toMatchSnapshot()
      })
    })

    // The reply is written in the conversation with the sender, where the transfer stands too
    // (Bernd, 28.09.2026) -- the address the chat mail's button has (P4c). In the rendered
    // attribute the `&` is `&amp;`, which the mail client reads as `&`.
    it('leads the reply into the conversation with the sender, not into the send form', () => {
      const html: string = result.originalMessage.html
      expect(html).toContain(
        `${CONFIG.COMMUNITY_URL}/contacts?with=3f9a1e2c-1111-4a2b-9c3d-000000000001&amp;community=aaaa1111-2222-4333-8444-555566667777`,
      )
      expect(html).not.toContain('/send/')
      expect(html).not.toContain('art=email')
    })

    it('makes an address in the memo a link', async () => {
      const sent: any = await sendTransactionReceivedEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        memo: 'For the workshop, see https://x.org/workshop',
        senderAlias: 'bibi',
        transactionAmount: GradidoUnit.fromNumber(10),
      })
      expect(sent.originalMessage.html).toMatch(
        /For the workshop, see <a href="https:\/\/x\.org\/workshop"[^>]*>https:\/\/x\.org\/workshop<\/a>/,
      )
    })
  })

  /**
   * The mail of a message between two members -- from the form "send an e-mail", and from the
   * chat, which has no subject (E-013).
   *
   * ⛔ Measured at the RENDERED mail: whether the subject block is there is a question about the
   * template, and only the html can answer it. The block is looked for as an attribute: its class
   * name alone is also in the stylesheet the layout puts in every mail.
   */
  describe('sendCustomEmail', () => {
    const message = {
      firstName: 'Peter',
      lastName: 'Lustig',
      email: 'peter@lustig.de',
      language: 'en',
      senderAlias: 'bibi',
      memo: 'Shall we meet at ten?',
      senderUuid: Uuid.parse('3f9a1e2c-1111-4a2b-9c3d-000000000001'),
      senderCommunityUuid: Uuid.parse('aaaa1111-2222-4333-8444-555566667777'),
    }
    // P4c: the reply opens the thread with the sender (`/contacts?with=`, since P4b). In the
    // rendered attribute the `&` is `&amp;`, which the mail client reads as `&`.
    const answerLink = `${CONFIG.COMMUNITY_URL}/contacts?with=3f9a1e2c-1111-4a2b-9c3d-000000000001&amp;community=aaaa1111-2222-4333-8444-555566667777`
    let withSubject: any
    let withoutSubject: any

    beforeAll(async () => {
      withSubject = await sendCustomEmail({ ...message, subject: 'About Saturday' })
      withoutSubject = await sendCustomEmail({ ...message, subject: '' })
    })

    it('renders the template of a message for the recipient', () => {
      expect(sendEmailTranslatedSpy).toBeCalledWith({
        receiver: { to: 'Peter Lustig <peter@lustig.de>' },
        template: 'customEmail',
        locals: expect.objectContaining({
          senderAlias: 'bibi',
          subject: 'About Saturday',
          memo: 'Shall we meet at ten?',
        }),
      })
      expect(withSubject.originalMessage.subject).toBe('bibi has sent you a message')
    })

    it('shows the subject in its block where the message has one', () => {
      const html = withSubject.originalMessage.html
      expect(html).toContain('class="subject-block"')
      expect(html).toContain('About Saturday')
    })

    it('leaves the block out where the message has none, rather than an empty box', () => {
      expect(withoutSubject.originalMessage.html).not.toContain('class="subject-block"')
    })

    it('carries the text and the reply button either way', () => {
      for (const sent of [withSubject, withoutSubject]) {
        const html = sent.originalMessage.html
        expect(html).toContain('class="memo-block"')
        expect(html).toContain('Shall we meet at ten?')
        expect(html).toContain(answerLink)
      }
    })

    // The send form in e-mail mode was the answer before the chat; the thread is now.
    it('leads the reply into the thread, not into the send form', () => {
      const html = withSubject.originalMessage.html
      expect(html).not.toContain('/send/')
      expect(html).not.toContain('art=email')
    })

    /**
     * The invitation to a video call is a chat message with the room's address in it, and the
     * member should be able to join from the mail. Measured at the RENDERED mail: the links
     * are pug's work, and only the html shows what pug made of the pieces.
     */
    describe('with addresses in the text', () => {
      const room = 'https://virtual.chaosdorf.space/0mw1hppxkzme'
      let sent: any

      beforeAll(async () => {
        sent = await sendCustomEmail({
          ...message,
          subject: 'Agenda: https://x.org/agenda',
          memo: `Video call: ${room}\nor write to a@b.de <img src=x onerror=alert(1)>`,
        })
      })

      it('makes each address a link whose text is the address', () => {
        const html = sent.originalMessage.html
        expect(html).toMatch(new RegExp(`<a href="${room}"[^>]*>${room}</a>`))
        expect(html).toMatch(/<a href="mailto:a@b\.de"[^>]*>a@b\.de<\/a>/)
        expect(html).toMatch(
          /<a href="https:\/\/x\.org\/agenda"[^>]*>https:\/\/x\.org\/agenda<\/a>/,
        )
      })

      it('keeps markup in the text as text', () => {
        const html = sent.originalMessage.html
        expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
        expect(html).not.toMatch(/<img[^>]*onerror/)
      })

      // ⛔ The text keeps its line breaks (`white-space: pre-line`), so a newline pug adds
      // around the pieces would show as a break the member never typed.
      it('adds no line break of its own around the pieces', () => {
        const html = sent.originalMessage.html
        const text = html.match(/<span class="human-text"[^>]*>([\s\S]*?)<\/span>/g)
        expect(text).toHaveLength(2)
        expect(text[1]).toMatch(
          new RegExp(`>Video call: <a [^>]*>${room}</a>\\nor write to <a [^>]*>a@b\\.de</a> &lt;`),
        )
        expect(text[1].split('\n')).toHaveLength(2)
      })

      it('gives the address once in the text part, and the button its target', () => {
        const text: string = sent.originalMessage.text
        expect(text.split(room)).toHaveLength(2)
        expect(text).toContain(`[${CONFIG.COMMUNITY_URL}/transactions]`)
      })
    })

    /**
     * A video invitation from the wallet (V4a, V5b): the room's address with the topic and, for a
     * planned call, its time after the `#`. Shown whole, the address ran out of the card -- its
     * tail has no `/`, the only place a mail client breaks an address (Bernd, 27.09.2026). The
     * mail shows the room, as the thread does, and the link keeps the whole address: Jitsi takes
     * the topic from it. Measured at the RENDERED mail.
     */
    describe('with a video invitation of our own', () => {
      const room = 'https://meet.weimarnetz.de/idpdd16o81l0'
      const planned = `${room}#config.subject=%22Videoanruf%22&gradido.start=1790686800&gradido.end=1790690400`
      /** The address as the rendered attribute carries it: `&` as `&amp;`. */
      const inAttribute = planned.replace(/&/g, '&amp;')
      const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      let sent: any

      beforeAll(async () => {
        sent = await sendCustomEmail({
          ...message,
          subject: '',
          memo: `📹 Videoanruf\n📅 Dienstag, 29. September 2026\n🕒 15:00–16:00 Uhr (MESZ)\nDer Raum liegt auf einem Jitsi-Server von Weimarnetz e. V. — ein Vorschlag, kein Dienst von Gradido: ${planned}`,
        })
      })

      it('shows the room, and links the whole address', () => {
        const html: string = sent.originalMessage.html
        expect(html).toMatch(
          new RegExp(`<a href="${escaped(inAttribute)}"[^>]*>${escaped(room)}</a>`),
        )
        expect(html).not.toContain(`>${inAttribute}<`)
      })

      it('gives the whole address in the text part, for a client without html', () => {
        expect(sent.originalMessage.text).toContain(planned)
      })

      // Any word or address too long for its line breaks at the card's edge instead.
      it('lets what is too long for a line break at the card’s edge', () => {
        const html: string = sent.originalMessage.html
        expect(html).toMatch(
          /<span class="human-text" style="[^"]*overflow-wrap: anywhere;[^"]*word-break: break-word;/,
        )
      })
    })

    // As in the thread: `**…**` is bold, never across a link, a lone star stays a star.
    it('shows **…** in the text in bold, as the thread does', async () => {
      const sent: any = await sendCustomEmail({
        ...message,
        subject: '**About** Saturday',
        memo: '**Now** or never: **https://x.org** *half',
      })
      const html = sent.originalMessage.html
      expect(html).toMatch(
        /<strong[^>]*>Now<\/strong> or never: \*\*<a href="https:\/\/x\.org"[^>]*>https:\/\/x\.org<\/a>\*\* \*half/,
      )
      // The subject is no thread message: its stars stay.
      expect(html).toContain('**About** Saturday')
    })

    /**
     * P7: a message with a picture. The mail says there is one, in a line before the text, and
     * shows none (MAIL-008: the mail is the nudge, the conversation the content). A picture
     * without a caption leaves no empty line for its text. Measured at the RENDERED mail.
     */
    describe('with a picture', () => {
      const NOTE = 'The message contains a picture – you can see it in the conversation.'
      let withText: any
      let withoutText: any

      beforeAll(async () => {
        withText = await sendCustomEmail({ ...message, subject: '', hasImage: true })
        withoutText = await sendCustomEmail({ ...message, subject: '', memo: '', hasImage: true })
      })

      it('says so in a line before the text', () => {
        const html: string = withText.originalMessage.html
        expect(html).toContain(NOTE)
        expect(html.indexOf(NOTE)).toBeLessThan(html.indexOf('Shall we meet at ten?'))
        expect(html).toContain(answerLink)
      })

      it('leaves no empty line for the text of a picture without a caption', () => {
        const html: string = withoutText.originalMessage.html
        expect(html).toContain(NOTE)
        expect(html).not.toMatch(/<span class="human-text"/)
        expect(html).not.toMatch(/<div class="p_content">\s*<\/div>/)
        expect(html).toContain(answerLink)
      })

      it('says nothing of a picture where the message carries none', () => {
        for (const sent of [withSubject, withoutSubject]) {
          expect(sent.originalMessage.html).not.toContain(NOTE)
          expect(sent.originalMessage.html).not.toContain('📷')
        }
      })

      it("says it in the recipient's language", async () => {
        const sent: any = await sendCustomEmail({
          ...message,
          language: 'de',
          subject: '',
          hasImage: true,
        })
        expect(sent.originalMessage.html).toContain(
          '📷 Die Nachricht enthält ein Bild – Du siehst es im Gespräch.',
        )
      })
    })

    // A bold run is text too: whatever markup it holds stays text.
    it('keeps markup in a bold run as text', async () => {
      const sent: any = await sendCustomEmail({
        ...message,
        subject: '',
        memo: 'Look: **<img src=x onerror=alert(1)>**',
      })
      const html = sent.originalMessage.html
      expect(html).toMatch(/<strong[^>]*>&lt;img src=x onerror=alert\(1\)&gt;<\/strong>/)
      expect(html).not.toMatch(/<img[^>]*onerror/)
    })

    // Coderabbit on #4012: the sender's uuid and the names of the values, never the message.
    it('writes neither the text nor the subject nor the address into the log', async () => {
      const loggers = ['sendEmailVariants', 'sendEmailTranslated'].map((name) =>
        getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.emails.${name}`),
      )
      const levels = ['trace', 'debug', 'info', 'warn', 'error']
      for (const logger of loggers) {
        for (const level of levels) {
          logger[level].mockClear()
        }
      }
      await sendCustomEmail({ ...message, subject: 'About Saturday' })
      const logged = loggers
        .flatMap((logger) => levels.flatMap((level) => logger[level].mock.calls))
        .flat()
        .map(String)
        .join('\n')
      expect(logged).toContain(message.senderUuid.toString())
      for (const secret of [message.memo, 'About Saturday', message.email, message.lastName]) {
        expect(logged).not.toContain(secret)
      }
    })
  })

  /**
   * Where a person's text stands INSIDE a translated sentence - a name in the greeting, a memo,
   * a moderator's message - it went through i18n's Mustache, which escaped it, and then through
   * pug, which escaped it again: the member read `https:&#x2F;&#x2F;…` and `D&#39;Angelo`.
   * Measured at the rendered mail, where a double escape shows as `&amp;` in front of an entity.
   */
  describe('text a person typed, inside a sentence', () => {
    let html: string

    beforeAll(async () => {
      const sent: any = await sendAddedContributionMessageEmail({
        firstName: 'Chloé',
        lastName: "D'Angelo",
        email: 'chloe@example.org',
        // Not English: the receiver's locale has to reach the templates' `t`.
        language: 'de',
        senderAlias: 'bibi',
        contributionMemo: "Oma's Garten / Hof",
        contributionFrontendLink,
        message: 'See https://gradido.net/faq?a=1&b=2 "now"',
      })
      html = sent.originalMessage.html
    })

    it('is escaped once', () => {
      expect(html).toContain("Hallo Chloé D'Angelo,")
      expect(html).toContain("„Oma's Garten / Hof“")
      expect(html).toContain('https://gradido.net/faq?a=1&amp;b=2')
      expect(html).toContain('&quot;now&quot;')
      expect(html).not.toMatch(/&amp;(#|amp;|quot;|lt;|gt;)/)
    })

    it("shows **…** in a moderator's message in bold, as the contribution's thread does, and not in the memo", async () => {
      const sent: any = await sendAddedContributionMessageEmail({
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        senderAlias: 'bibi',
        contributionMemo: '**Garden** work',
        contributionFrontendLink,
        message: '**Please** add the hours.',
      })
      const html = sent.originalMessage.html
      expect(html).toMatch(/„<strong[^>]*>Please<\/strong> add the hours\.“/)
      expect(html).toContain('“**Garden** work”')
    })

    it('says that a picture goes with the message, before the words or without any', async () => {
      const sent = async (message: string, hasImage?: boolean): Promise<string> => {
        const mail: any = await sendAddedContributionMessageEmail({
          firstName: 'Bibi',
          lastName: 'Bloxberg',
          email: 'bibi@bloxberg.de',
          language: 'de',
          senderAlias: 'peter',
          contributionMemo: 'Garten',
          contributionFrontendLink,
          message,
          hasImage,
        })
        return mail.originalMessage.html
      }
      const note = '📷 Die Nachricht enthält ein Bild – Du siehst es im Gespräch.'
      expect(await sent('Welche Beete?')).not.toContain(note)
      const captioned = await sent('Welche Beete?', true)
      expect(captioned.indexOf(note)).toBeGreaterThan(0)
      expect(captioned.indexOf(note)).toBeLessThan(captioned.indexOf('Welche Beete?'))
      const alone = await sent('', true)
      expect(alone).toContain(note)
      expect(alone).not.toContain('„“')
    })

    it('makes an address in it a link, as anywhere else', () => {
      expect(html).toMatch(
        /„See <a href="https:\/\/gradido\.net\/faq\?a=1&amp;b=2"[^>]*>https:\/\/gradido\.net\/faq\?a=1&amp;b=2<\/a> &quot;now&quot;“/,
      )
    })

    it('makes an address in the memo of a redeemed link and of a card payment a link', async () => {
      const memo = 'Thanks! https://x.org/thanks'
      const link = /<a href="https:\/\/x\.org\/thanks"[^>]*>https:\/\/x\.org\/thanks<\/a>/
      const common = {
        firstName: 'Peter',
        lastName: 'Lustig',
        email: 'peter@lustig.de',
        language: 'en',
        transactionMemo: memo,
        transactionAmount: GradidoUnit.fromNumber(10),
      }
      const redeemed: any = await sendTransactionLinkRedeemedEmail({
        ...common,
        senderAlias: 'bibi',
        senderCommunity: 'Gradido',
      })
      const paid: any = await sendThankYouCardPaidEmail({
        ...common,
        recipientName: 'Bibi',
        recipientCommunity: 'Gradido',
        cardLabel: 'Card 1',
        cardId: 1,
      })
      expect(redeemed.originalMessage.html).toMatch(link)
      expect(paid.originalMessage.html).toMatch(link)
    })
  })
})
