// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { t } from '@/i18n'
import { supportTicketRefusal } from './SupportTicket.logic'

describe('supportTicketRefusal', () => {
  it('words the limits with their numbers', () => {
    expect(supportTicketRefusal('SUPPORT_TICKETS_PER_DAY_REACHED')).toBe(
      t('support.perDayReached', { max: 10 }),
    )
    expect(supportTicketRefusal('SUPPORT_TICKET_MESSAGES_REACHED')).toBe(
      t('support.messagesReached', { max: 100 }),
    )
  })

  it('reads a request that is gone, or not open any more, as changed meanwhile', () => {
    expect(supportTicketRefusal('SUPPORT_TICKET_NOT_FOUND')).toBe(t('support.changed'))
  })

  it('says only that it did not work, where the server says anything else', () => {
    expect(supportTicketRefusal('SUPPORT_TICKET_NOT_STORED')).toBe(t('support.failed'))
  })
})
