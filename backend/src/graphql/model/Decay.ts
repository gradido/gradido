import { Decay as DecayInterface, Duration, decaySchema, GradidoUnit } from 'shared'
import { Field, ObjectType } from 'type-graphql'
import * as v from 'valibot'

@ObjectType()
export class Decay {
  public constructor(input?: DecayInterface) {
    if (input) {
      const { balance, decay, start, end, duration } = v.parse(decaySchema, input)
      this.balance = balance
      this.decay = decay
      this.start = start
      this.end = end
      this.duration = duration
    } else {
      this.balance = new GradidoUnit(0n)
      this.decay = new GradidoUnit(0n)
      this.start = null
      this.end = null
      this.duration = null
    }
  }

  @Field(() => GradidoUnit)
  balance: GradidoUnit

  @Field(() => GradidoUnit)
  decay: GradidoUnit

  @Field(() => Date, { nullable: true })
  start: Date | null

  @Field(() => Date, { nullable: true })
  end: Date | null

  @Field(() => Duration, { nullable: true })
  duration: Duration | null
}
