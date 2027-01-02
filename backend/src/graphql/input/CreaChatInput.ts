import { IsOptional, IsString } from 'class-validator'
import { Field, InputType } from 'type-graphql'

/**
 * One message the moderator sends to Crea. An empty threadId opens a new thread. `kind` is the chat
 * it is for, 'moderation' or 'support' (CreaChatResolver checks it); none is the moderation's.
 */
@InputType()
export class CreaChatInput {
  @Field()
  @IsString()
  message: string

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  threadId?: string | null

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  kind?: string | null
}
