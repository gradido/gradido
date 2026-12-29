// AI-GENERATED — not an architecture reference
import type { Result } from 'shared/browser'
import { request } from '@/graphql/client'
import { contributionMessageImage } from '@/graphql/contributions'
import { supportTicketImage } from '@/graphql/supportTickets'
import { pictureAnswer } from '@/schema/Answer'

/** Asks for a picture of a thread by its `imageUuid`: an image source, null where it is not there. */
export type PictureQuery = (variables: Record<string, unknown>) => Promise<Result<string | null>>

export const contributionPicture: PictureQuery = (variables) =>
  request(contributionMessageImage, variables, pictureAnswer('contributionMessageImage'))

export const supportPicture: PictureQuery = (variables) =>
  request(supportTicketImage, variables, pictureAnswer('supportTicketImage'))
