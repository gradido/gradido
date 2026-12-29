// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { Field, Int, ObjectType } from 'type-graphql'

/**
 * A picture in a chat message (P7) or in a support request, as the message names it: what to fetch
 * it by (chatMessageImage, supportTicketImage), and its size, which the bubble takes its room from before it has come.
 * Never the picture itself -- a page of a hundred messages would carry megabytes.
 */
@ObjectType()
export class ChatMessageImage {
  constructor(info: { imageUuid: Uuid; width: number; height: number }) {
    this.imageUuid = info.imageUuid
    this.width = info.width
    this.height = info.height
  }

  @Field(() => String)
  imageUuid: Uuid

  @Field(() => Int)
  width: number

  @Field(() => Int)
  height: number
}
