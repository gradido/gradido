// AI-GENERATED — not an architecture reference
import type { DocumentNode } from 'graphql'
import type { Result } from 'shared/browser'
import * as v from 'valibot'
import { adminContributionMessageImage } from '@/graphql/adminListContributionMessages'
import { type GraphqlRequestError, graphqlRequest } from '@/graphql/client'
import { adminSupportTicketImage } from '@/graphql/supportTickets.graphql'

/** Asks for a picture of a thread: an image source, null where there is none to see. */
export type PictureQuery = (
  imageUuid: string,
) => Promise<Result<string | null, GraphqlRequestError>>

function pictureQuery(document: DocumentNode, field: string): PictureQuery {
  const schema = v.object({ [field]: v.nullable(v.string()) })
  return async (imageUuid) => {
    const answer = await graphqlRequest(document, { imageUuid })
    if (!answer.success) {
      return answer
    }
    const picture = v.parse(schema, answer.value)[field]
    return { success: true, value: picture && `data:image/jpeg;base64,${picture}` }
  }
}

export const contributionPicture = pictureQuery(
  adminContributionMessageImage,
  'adminContributionMessageImage',
)
export const supportPicture = pictureQuery(adminSupportTicketImage, 'adminSupportTicketImage')
