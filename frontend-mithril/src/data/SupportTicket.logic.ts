// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import { pictureFailure } from '@frontend/utils/messagePicture'
import { SUPPORT_TICKET_MESSAGES_MAX, SUPPORT_TICKETS_PER_DAY_MAX } from 'shared/browser'
import { t } from '@/i18n'

/** What the member is told where the server refuses a request or a message in one, by its code. */
export function supportTicketRefusal(message: string) {
  if (message.includes('SUPPORT_TICKETS_OFF')) {
    return t('support.off', { mail: CONFIG.COMMUNITY_SUPPORT_MAIL })
  }
  if (message.includes('SUPPORT_TICKETS_PER_DAY_REACHED')) {
    return t('support.perDayReached', { max: SUPPORT_TICKETS_PER_DAY_MAX })
  }
  if (message.includes('SUPPORT_TICKET_MESSAGES_REACHED')) {
    return t('support.messagesReached', { max: SUPPORT_TICKET_MESSAGES_MAX })
  }
  // gone, or not open any more
  if (message.includes('SUPPORT_TICKET_NOT_FOUND')) {
    return t('support.changed')
  }
  return pictureFailure(t, { message }) ?? t('support.failed')
}
