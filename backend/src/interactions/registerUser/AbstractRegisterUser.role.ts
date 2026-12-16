import { Logger } from 'log4js'
import { CONFIG } from '@/config'
import { CreateUser } from './createUser.schema'

// T is what the role parsed its input into: CreateUser for the plain registration, the narrower
// type of its own schema for a variant - so `this.user` carries the fields the variant lives on.
export abstract class AbstractRegisterUserRole<T extends CreateUser = CreateUser> {
  constructor(
    protected user: T,
    protected startDate = new Date(),
  ) {}
  // where the activation mail leads: the wallet's page, or the lite wallet's for a registration made there
  public verificationLink = CONFIG.EMAIL_LINK_VERIFICATION
  public abstract run(logger: Logger): Promise<number>
  public abstract getRoleTitle(): string
}
