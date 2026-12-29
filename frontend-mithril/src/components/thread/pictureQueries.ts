// AI-GENERATED — not an architecture reference
import type { Result } from 'shared/browser'
import { request } from '@/graphql/client'
import { contributionImage } from '@/graphql/contributions'
import { supportTicketImage } from '@/graphql/supportTickets'
import { pictureAnswer } from '@/schema/Answer'

/**
 * Asks by its `imageUuid` for a picture filed with a contribution or a request, or with a message
 * of its thread: an image source, null where it is not there.
 */
export type PictureQuery = (variables: Record<string, unknown>) => Promise<Result<string | null>>

export const contributionPicture: PictureQuery = (variables) =>
  request(contributionImage, variables, pictureAnswer('contributionImage'))

export const supportPicture: PictureQuery = (variables) =>
  request(supportTicketImage, variables, pictureAnswer('supportTicketImage'))
