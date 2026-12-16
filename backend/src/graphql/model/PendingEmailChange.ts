import { issuedAt, UserContactSelect } from 'database'
import { Field, ObjectType } from 'type-graphql'
import { resendAllowedAt } from '@/data/EmailVerificationCode.logic'

/**
 * What the settings page shows while a change is under way: which address is waiting
 * for its click, and from when on the mail may be sent again. Nothing else about the
 * row leaves the server - no codes, no id.
 */
@ObjectType()
export class PendingEmailChange {
  constructor(
    contact: Pick<UserContactSelect, 'email' | 'createdAt' | 'updatedAt'>,
    lastRequestAt: Date | null,
  ) {
    this.email = contact.email
    this.requestedAt = issuedAt(contact)
    this.resendAllowedAt = resendAllowedAt(lastRequestAt ?? issuedAt(contact))
  }

  @Field(() => String)
  email: string

  @Field(() => Date)
  requestedAt: Date

  @Field(() => Date)
  resendAllowedAt: Date
}
