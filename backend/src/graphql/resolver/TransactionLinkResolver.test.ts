import { inspect } from 'node:util'
import { UnconfirmedContribution } from '@model/UnconfirmedContribution'
import {
  ApolloServerTestClient,
  cleanDB,
  resetToken,
  testEnvironment,
  useFakeTimersForDrizzle,
} from '@test/helpers'
import { getLogger } from 'config-schema/test/testSetup'
import { sendTransactionLinkRedeemedEmail } from 'core'
import {
  AppDatabase,
  creationFactory,
  ContributionLink as DbContributionLink,
  Event as DbEvent,
  DbUser,
  dbInsertEvent,
  EventType,
  Transaction,
  transactionLinkFactory,
  User,
  UserContact,
} from 'database'
import { GraphQLError } from 'graphql'
import { GradidoUnit } from 'shared'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { creations } from '@/seeds/creation/index'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import {
  confirmContribution,
  createContribution,
  createContributionLink,
  createTransactionLink,
  deleteTransactionLink,
  login,
  redeemTransactionLink,
  updateContribution,
} from '@/seeds/graphql/mutations'
import { listTransactionLinksAdmin } from '@/seeds/graphql/queries'
import { transactionLinks } from '@/seeds/transactionLink/index'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { peterLustig } from '@/seeds/users/peter-lustig'
import { transactionLinkCode } from './TransactionLinkResolver'

const logErrorLogger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.server.LogError`)
const redeemLogger = getLogger(
  `${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.TransactionLinkResolver.redeemTransactionLink`,
)

// Only the one mail this file makes assertions about; everything else in `core` stays real.
jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendTransactionLinkRedeemedEmail: jest.fn(),
  }
})

CONFIG.DLT_ACTIVE = false

// mock semaphore to allow use fake timers
// jest.mock('database/src/util/TRANSACTIONS_LOCK')
// TRANSACTIONS_LOCK.acquire = jest.fn().mockResolvedValue(jest.fn())

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let db: AppDatabase
let testEnv: {
  mutate: ApolloServerTestClient['mutate']
  query: ApolloServerTestClient['query']
  db: AppDatabase
}

let user: DbUser

beforeAll(async () => {
  testEnv = await testEnvironment()
  mutate = testEnv.mutate
  query = testEnv.query
  db = testEnv.db
  await cleanDB()
  await userFactoryDrizzle(bibiBloxberg)
  await userFactoryDrizzle(peterLustig)
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

describe('TransactionLinkResolver', () => {
  describe('createTransactionLink', () => {
    describe('unauthenticated', () => {
      it('throws an error', async () => {
        jest.clearAllMocks()
        resetToken()
        await expect(
          mutate({ mutation: createTransactionLink, variables: { amount: '0', memo: 'Test' } }),
        ).resolves.toEqual(
          expect.objectContaining({
            errors: [new GraphQLError('401 Unauthorized')],
          }),
        )
      })
    })

    describe('authenticated', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
        })
      })

      it('throws error when amount is zero', async () => {
        jest.clearAllMocks()
        const { errors: errorObjects } = await mutate({
          mutation: createTransactionLink,
          variables: {
            amount: '0',
            memo: 'Test Test',
          },
        })
        expect(errorObjects).toMatchObject([
          {
            message: 'Argument Validation Error',
            extensions: {
              validationErrors: [
                {
                  property: 'amount',
                  constraints: {
                    isPositiveGradidoUnit: 'The amount must be a positive value amount',
                  },
                },
              ],
            },
          },
        ])
      })

      it('throws error when amount is negative', async () => {
        jest.clearAllMocks()
        const { errors: errorObjects } = await mutate({
          mutation: createTransactionLink,
          variables: {
            amount: '-10',
            memo: 'Test Test',
          },
        })
        expect(errorObjects).toMatchObject([
          {
            message: 'Argument Validation Error',
            extensions: {
              validationErrors: [
                {
                  property: 'amount',
                  constraints: {
                    isPositiveGradidoUnit: 'The amount must be a positive value amount',
                  },
                },
              ],
            },
          },
        ])
      })

      it('throws error when memo text is too short', async () => {
        jest.clearAllMocks()
        const { errors: errorObjects } = await mutate({
          mutation: createTransactionLink,
          variables: {
            amount: '100',
            memo: 'Test',
          },
        })
        expect(errorObjects).toMatchObject([
          {
            message: 'Argument Validation Error',
            extensions: {
              validationErrors: [
                {
                  property: 'memo',
                  constraints: {
                    minLength: 'memo must be longer than or equal to 5 characters',
                  },
                },
              ],
            },
          },
        ])
      })

      it('throws error when memo text is too long', async () => {
        jest.clearAllMocks()
        const { errors: errorObjects } = await mutate({
          mutation: createTransactionLink,
          variables: {
            identifier: 'peter@lustig.de',
            amount: '100',
            memo: 'test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test test',
          },
        })
        expect(errorObjects).toMatchObject([
          {
            message: 'Argument Validation Error',
            extensions: {
              validationErrors: [
                {
                  property: 'memo',
                  constraints: {
                    maxLength: 'memo must be shorter than or equal to 512 characters',
                  },
                },
              ],
            },
          },
        ])
      })

      it('throws error when user has not enough GDD', async () => {
        jest.clearAllMocks()
        await expect(
          mutate({
            mutation: createTransactionLink,
            variables: {
              amount: '1001',
              memo: 'Test Test',
            },
          }),
        ).resolves.toMatchObject({
          errors: [new GraphQLError('User has not enough GDD')],
        })
      })
      it('logs the error "User has not enough GDD"', () => {
        expect(logErrorLogger.error).toHaveBeenCalledWith(
          'User has not enough GDD',
          expect.any(Number),
        )
      })
    })
  })

  describe('redeemTransactionLink', () => {
    afterAll(async () => {
      await cleanDB()
      resetToken()
    })

    let contributionId: number

    describe('unauthenticated', () => {
      it('throws an error', async () => {
        jest.clearAllMocks()
        resetToken()
        await expect(
          mutate({ mutation: redeemTransactionLink, variables: { code: 'CL-123456' } }),
        ).resolves.toEqual(
          expect.objectContaining({
            errors: [new GraphQLError('401 Unauthorized')],
          }),
        )
      })
    })

    describe('authenticated', () => {
      describe('contributionLink', () => {
        describe('input not valid', () => {
          beforeAll(async () => {
            await mutate({
              mutation: login,
              variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
            })
          })

          it('throws error when link does not exists', async () => {
            jest.clearAllMocks()
            await expect(
              mutate({
                mutation: redeemTransactionLink,
                variables: {
                  code: 'CL-123456',
                },
              }),
            ).resolves.toMatchObject({
              errors: [new GraphQLError('Creation from contribution link was not successful')],
            })
          })

          it('logs the error "No contribution link found to given code"', () => {
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'No contribution link found to given code',
              'CL-123456',
            )
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'Creation from contribution link was not successful',
              new Error('No contribution link found to given code'),
            )
          })

          const now = new Date()
          const validFrom = new Date(now.getFullYear() + 1, 0, 1)

          it('throws error when link is not valid yet', async () => {
            jest.clearAllMocks()
            const {
              data: { createContributionLink: contributionLink },
            } = await mutate({
              mutation: createContributionLink,
              variables: {
                amount: '5',
                name: 'Daily Contribution  Link',
                memo: 'Thank you for contribute daily to the community',
                cycle: 'DAILY',
                validFrom: validFrom.toISOString(),
                validTo: new Date(now.getFullYear() + 1, 11, 31, 23, 59, 59, 999).toISOString(),
                maxAmountPerMonth: '200',
                maxPerCycle: 1,
              },
            })
            await expect(
              mutate({
                mutation: redeemTransactionLink,
                variables: {
                  code: `CL-${contributionLink.code}`,
                },
              }),
            ).resolves.toMatchObject({
              errors: [new GraphQLError('Creation from contribution link was not successful')],
            })
            await DbContributionLink.createQueryBuilder().delete().execute()
          })

          it('logs the error "Contribution link is not valid yet"', () => {
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'Contribution link is not valid yet',
              validFrom,
            )
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'Creation from contribution link was not successful',
              new Error('Contribution link is not valid yet'),
            )
          })

          it('throws error when contributionLink cycle is invalid', async () => {
            jest.clearAllMocks()
            const now = new Date()
            const {
              data: { createContributionLink: contributionLink },
            } = await mutate({
              mutation: createContributionLink,
              variables: {
                amount: '5',
                name: 'Daily Contribution  Link',
                memo: 'Thank you for contribute daily to the community',
                cycle: 'INVALID',
                validFrom: new Date(now.getFullYear(), 0, 1).toISOString(),
                validTo: new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999).toISOString(),
                maxAmountPerMonth: '200',
                maxPerCycle: 1,
              },
            })
            await expect(
              mutate({
                mutation: redeemTransactionLink,
                variables: {
                  code: `CL-${contributionLink.code}`,
                },
              }),
            ).resolves.toMatchObject({
              errors: [new GraphQLError('Creation from contribution link was not successful')],
            })
            await DbContributionLink.createQueryBuilder().delete().execute()
          })

          it('logs the error "Contribution link has unknown cycle"', () => {
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'Contribution link has unknown cycle',
              'INVALID',
            )
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'Creation from contribution link was not successful',
              new Error('Contribution link has unknown cycle'),
            )
          })

          const validTo = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 0)
          it('throws error when link is no longer valid', async () => {
            jest.clearAllMocks()
            const {
              data: { createContributionLink: contributionLink },
            } = await mutate({
              mutation: createContributionLink,
              variables: {
                amount: '5',
                name: 'Daily Contribution  Link',
                memo: 'Thank you for contribute daily to the community',
                cycle: 'DAILY',
                validFrom: new Date(now.getFullYear() - 1, 0, 1).toISOString(),
                validTo: validTo.toISOString(),
                maxAmountPerMonth: '200',
                maxPerCycle: 1,
              },
            })
            await expect(
              mutate({
                mutation: redeemTransactionLink,
                variables: {
                  code: `CL-${contributionLink.code}`,
                },
              }),
            ).resolves.toMatchObject({
              errors: [new GraphQLError('Creation from contribution link was not successful')],
            })
            await DbContributionLink.createQueryBuilder().delete().execute()
          })

          it('logs the error "Contribution link is no longer valid"', () => {
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'Contribution link is no longer valid',
              validTo,
            )
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'Creation from contribution link was not successful',
              new Error('Contribution link is no longer valid'),
            )
          })
        })

        describe('redeem daily Contribution Link', () => {
          const now = new Date()
          let contributionLink: DbContributionLink | undefined
          let contribution: UnconfirmedContribution | undefined

          beforeAll(async () => {
            await mutate({
              mutation: login,
              variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
            })
            await mutate({
              mutation: createContributionLink,
              variables: {
                amount: '5',
                name: 'Daily Contribution  Link',
                memo: 'Thank you for contribute daily to the community',
                cycle: 'DAILY',
                validFrom: new Date(now.getFullYear(), 0, 1).toISOString(),
                validTo: new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999).toISOString(),
                maxAmountPerMonth: '200',
                maxPerCycle: 1,
              },
            })
          })

          afterAll(async () => {
            await Transaction.createQueryBuilder().delete().execute()
          })

          it('has a daily contribution link in the database', async () => {
            const cls = await DbContributionLink.find()
            expect(cls).toHaveLength(1)
            contributionLink = cls[0]
            expect(contributionLink).toEqual(
              expect.objectContaining({
                id: expect.any(Number),
                name: 'Daily Contribution  Link',
                memo: 'Thank you for contribute daily to the community',
                validFrom: new Date(now.getFullYear(), 0, 1),
                validTo: new Date(now.getFullYear(), 11, 31, 23, 59, 59, 0),
                cycle: 'DAILY',
                maxPerCycle: 1,
                totalMaxCountOfContribution: null,
                maxAccountBalance: null,
                minGapHours: null,
                createdAt: expect.any(Date),
                deletedAt: null,
                code: expect.stringMatching(/^[0-9a-f]{24,24}$/),
                linkEnabled: true,
                amount: GradidoUnit.fromNumber(5),
                maxAmountPerMonth: GradidoUnit.fromNumber(200),
              }),
            )
          })

          describe('user has pending contribution of 1000 GDD', () => {
            beforeAll(async () => {
              await mutate({
                mutation: login,
                variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
              })
              const result = await mutate({
                mutation: createContribution,
                variables: {
                  amount: '1000',
                  memo: 'I was brewing potions for the community the whole month',
                  contributionDate: now.toISOString(),
                },
              })
              contribution = result.data.createContribution
              contributionId = result.data.createContribution.id
            })

            it('does not allow the user to redeem the contribution link', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({
                  mutation: redeemTransactionLink,
                  variables: {
                    code: 'CL-' + (contributionLink ? contributionLink.code : ''),
                  },
                }),
              ).resolves.toMatchObject({
                errors: [new GraphQLError('Creation from contribution link was not successful')],
              })
            })

            it('logs the error "Creation from contribution link was not successful"', () => {
              expect(logErrorLogger.error).toHaveBeenCalledWith(
                'Creation from contribution link was not successful',
                new Error(
                  'The amount to be created exceeds the amount still available for this month',
                ),
              )
            })
          })

          describe('user has no pending contributions that would not allow to redeem the link', () => {
            beforeAll(async () => {
              await mutate({
                mutation: login,
                variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
              })
              await mutate({
                mutation: updateContribution,
                variables: {
                  contributionId: contribution ? contribution.id : -1,
                  amount: '800',
                  memo: 'I was brewing potions for the community the whole month',
                  contributionDate: now.toISOString(),
                },
              })
            })

            it('allows the user to redeem the contribution link', async () => {
              await expect(
                mutate({
                  mutation: redeemTransactionLink,
                  variables: {
                    code: 'CL-' + (contributionLink ? contributionLink.code : ''),
                  },
                }),
              ).resolves.toMatchObject({
                data: {
                  redeemTransactionLink: true,
                },
                errors: undefined,
              })
            })

            it('stores the CONTRIBUTION_LINK_REDEEM event in the database', async () => {
              const userConatct = await UserContact.findOneOrFail({
                where: { email: 'bibi@bloxberg.de' },
                relations: ['user'],
              })
              await expect(DbEvent.find()).resolves.toContainEqual(
                expect.objectContaining({
                  type: EventType.CONTRIBUTION_LINK_REDEEM,
                  affectedUserId: userConatct.user.id,
                  actingUserId: userConatct.user.id,
                  involvedTransactionId: expect.any(Number),
                  involvedContributionId: expect.any(Number),
                  involvedContributionLinkId: contributionLink?.id,
                  amount: contributionLink?.amount,
                }),
              )
            })

            it('does not allow the user to redeem the contribution link a second time on the same day', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({
                  mutation: redeemTransactionLink,
                  variables: {
                    code: 'CL-' + (contributionLink ? contributionLink.code : ''),
                  },
                }),
              ).resolves.toMatchObject({
                errors: [new GraphQLError('Creation from contribution link was not successful')],
              })
            })

            it('logs the error "Creation from contribution link was not successful"', () => {
              expect(logErrorLogger.error).toHaveBeenCalledWith(
                'Creation from contribution link was not successful',
                new Error('Contribution link already redeemed today'),
              )
            })

            describe('after one day', () => {
              beforeAll(async () => {
                // The login below reads the member's confirmed addresses through Drizzle.
                useFakeTimersForDrizzle()
                setTimeout(jest.fn(), 1000 * 60 * 60 * 24)
                jest.runAllTimers()
                await mutate({
                  mutation: login,
                  variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
                })
              })

              afterAll(() => {
                jest.useRealTimers()
              })

              it('allows the user to redeem the contribution link again', async () => {
                await expect(
                  mutate({
                    mutation: redeemTransactionLink,
                    variables: {
                      code: 'CL-' + (contributionLink ? contributionLink.code : ''),
                    },
                  }),
                ).resolves.toMatchObject({
                  data: {
                    redeemTransactionLink: true,
                  },
                  errors: undefined,
                })
              })

              it('does not allow the user to redeem the contribution link a second time on the same day', async () => {
                jest.clearAllMocks()
                await expect(
                  mutate({
                    mutation: redeemTransactionLink,
                    variables: {
                      code: 'CL-' + (contributionLink ? contributionLink.code : ''),
                    },
                  }),
                ).resolves.toMatchObject({
                  errors: [new GraphQLError('Creation from contribution link was not successful')],
                })
              })

              it('logs the error "Creation from contribution link was not successful"', () => {
                expect(logErrorLogger.error).toHaveBeenCalledWith(
                  'Creation from contribution link was not successful',
                  new Error('Contribution link already redeemed today'),
                )
              })
            })
          })
        })
      })

      describe('transaction link', () => {
        beforeEach(() => {
          jest.clearAllMocks()
        })

        describe('link does not exits', () => {
          beforeAll(async () => {
            await mutate({
              mutation: login,
              variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
            })
          })

          it('throws and logs the error', async () => {
            await expect(
              mutate({
                mutation: redeemTransactionLink,
                variables: {
                  code: 'not-valid',
                },
              }),
            ).resolves.toMatchObject({
              errors: [new GraphQLError('Transaction link not found')],
            })
            expect(logErrorLogger.error).toHaveBeenCalledWith(
              'Transaction link not found',
              'not-valid',
            )
          })
        })

        describe('link exists', () => {
          let myCode: string
          let myId: number

          beforeAll(async () => {
            await mutate({
              mutation: login,
              variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
            })
            await mutate({
              mutation: confirmContribution,
              variables: { id: contributionId },
            })
            await mutate({
              mutation: login,
              variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
            })
            const {
              data: {
                createTransactionLink: { id, code },
              },
            } = await mutate({
              mutation: createTransactionLink,
              variables: {
                amount: '200',
                memo: 'This is a transaction link from bibi',
              },
            })
            myCode = code
            myId = id
          })

          it('stores the TRANSACTION_LINK_CREATE event in the database', async () => {
            const userConatct = await UserContact.findOneOrFail({
              where: { email: 'bibi@bloxberg.de' },
              relations: ['user'],
            })
            await expect(DbEvent.find()).resolves.toContainEqual(
              expect.objectContaining({
                type: EventType.TRANSACTION_LINK_CREATE,
                affectedUserId: userConatct.user.id,
                actingUserId: userConatct.user.id,
                involvedTransactionLinkId: myId,
                amount: GradidoUnit.fromNumber(200),
              }),
            )
          })

          it('refuses the link of a member whose account is deleted', async () => {
            const { userId } = await UserContact.findOneOrFail({
              where: { email: 'bibi@bloxberg.de' },
            })
            await mutate({
              mutation: login,
              variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
            })
            await User.update({ id: userId }, { deletedAt: new Date() })
            try {
              await expect(
                mutate({ mutation: redeemTransactionLink, variables: { code: myCode } }),
              ).resolves.toMatchObject({
                errors: [new GraphQLError('Linked user not found for given link')],
              })
            } finally {
              await User.update({ id: userId }, { deletedAt: null })
            }
          })

          describe('own link', () => {
            beforeAll(async () => {
              await mutate({
                mutation: login,
                variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
              })
            })

            it('throws and logs an error', async () => {
              await expect(
                mutate({
                  mutation: redeemTransactionLink,
                  variables: {
                    code: myCode,
                  },
                }),
              ).resolves.toMatchObject({
                errors: [new GraphQLError('Cannot redeem own transaction link')],
              })
              expect(logErrorLogger.error).toHaveBeenCalledWith(
                'Cannot redeem own transaction link',
                expect.any(Number),
              )
            })
            it('delete own link', async () => {
              await expect(
                mutate({
                  mutation: deleteTransactionLink,
                  variables: {
                    id: myId,
                  },
                }),
              ).resolves.toMatchObject({
                data: { deleteTransactionLink: true },
              })
            })

            it('stores the TRANSACTION_LINK_DELETE event in the database', async () => {
              const userConatct = await UserContact.findOneOrFail({
                where: { email: 'bibi@bloxberg.de' },
                relations: ['user'],
              })
              await expect(DbEvent.find()).resolves.toContainEqual(
                expect.objectContaining({
                  type: EventType.TRANSACTION_LINK_DELETE,
                  affectedUserId: userConatct.user.id,
                  actingUserId: userConatct.user.id,
                  involvedTransactionLinkId: myId,
                }),
              )
            })
          })

          describe('other link', () => {
            beforeAll(async () => {
              await mutate({
                mutation: login,
                variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
              })
              const {
                data: {
                  createTransactionLink: { id, code },
                },
              } = await mutate({
                mutation: createTransactionLink,
                variables: {
                  amount: '200',
                  memo: 'This is a transaction link from bibi',
                },
              })
              myCode = code
              myId = id
              await mutate({
                mutation: login,
                variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
              })
            })

            it('successfully redeems link', async () => {
              await expect(
                mutate({
                  mutation: redeemTransactionLink,
                  variables: {
                    code: myCode,
                  },
                }),
              ).resolves.toMatchObject({
                data: { redeemTransactionLink: true },
                errors: undefined,
              })
              // In the same test as the redemption, not in one of its own: this block's
              // `beforeEach` clears every mock, so a later `it` would always see no calls.
              const redeemer = await UserContact.findOneOrFail({
                where: { email: 'peter@lustig.de' },
                relations: ['user'],
              })
              expect(sendTransactionLinkRedeemedEmail).toHaveBeenCalledWith(
                expect.objectContaining({
                  newMember: false,
                  // To the one who made the link, about the one who accepted it -- named by
                  // the pair the mail's button opens their conversation with.
                  email: 'bibi@bloxberg.de',
                  senderUuid: redeemer.user.gradidoID,
                  senderCommunityUuid: redeemer.user.communityUuid,
                }),
              )
              // The log is told which link it was, not its row: not its code, not its text.
              const noted = (redeemLogger.info as jest.Mock).mock.calls
              expect(noted).toContainEqual([
                'transactionLink',
                { id: myId, userId: expect.any(Number) },
              ])
              // All of it as the log would write it: strings as they are, objects through
              // inspect.
              const written = noted
                .map((args) =>
                  args
                    .map((arg: unknown) =>
                      typeof arg === 'string' ? arg : inspect(arg, { depth: 5 }),
                    )
                    .join(' '),
                )
                .join('\n')
              expect(written).toContain('executeTransaction')
              expect(written).not.toContain(myCode)
              expect(written).not.toContain('This is a transaction link from bibi')
            })

            it('stores the TRANSACTION_LINK_REDEEM event in the database', async () => {
              const creator = await UserContact.findOneOrFail({
                where: { email: 'bibi@bloxberg.de' },
                relations: ['user'],
              })
              const redeemer = await UserContact.findOneOrFail({
                where: { email: 'peter@lustig.de' },
                relations: ['user'],
              })
              await expect(DbEvent.find()).resolves.toContainEqual(
                expect.objectContaining({
                  type: EventType.TRANSACTION_LINK_REDEEM,
                  affectedUserId: redeemer.user.id,
                  actingUserId: redeemer.user.id,
                  involvedUserId: creator.user.id,
                  involvedTransactionLinkId: myId,
                  amount: GradidoUnit.fromNumber(200),
                }),
              )
            })
          })

          describe('a link the redeemer once registered with', () => {
            let arrivalCode: string

            beforeAll(async () => {
              await mutate({
                mutation: login,
                variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
              })
              const {
                data: {
                  createTransactionLink: { id, code },
                },
              } = await mutate({
                mutation: createTransactionLink,
                variables: {
                  amount: '200',
                  memo: 'This is a transaction link from bibi',
                },
              })
              arrivalCode = code
              const redeemer = await UserContact.findOneOrFail({
                where: { email: 'peter@lustig.de' },
                relations: ['user'],
              })
              // The registration event, in the shape `RegisterUserFromTransactionLinkRole` writes it when the
              // account was opened with a redeem code.
              await dbInsertEvent({
                type: EventType.USER_REGISTER_REDEEM,
                affectedUserId: redeemer.user.id,
                actingUserId: redeemer.user.id,
                involvedTransactionLinkId: id,
              })
              await mutate({
                mutation: login,
                variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
              })
            })

            it('tells the creator that the account is new', async () => {
              await expect(
                mutate({
                  mutation: redeemTransactionLink,
                  variables: {
                    code: arrivalCode,
                  },
                }),
              ).resolves.toMatchObject({
                data: { redeemTransactionLink: true },
                errors: undefined,
              })
              expect(sendTransactionLinkRedeemedEmail).toHaveBeenCalledWith(
                expect.objectContaining({ newMember: true }),
              )
            })
          })
        })
      })
    })
  })

  describe('listTransactionLinksAdmin', () => {
    const variables = {
      userId: 1, // dummy, may be replaced
      filters: null,
      currentPage: 1,
      pageSize: 5,
    }

    afterAll(async () => {
      await cleanDB()
      resetToken()
    })

    describe('unauthenticated', () => {
      it('returns an error', async () => {
        await expect(
          query({
            query: listTransactionLinksAdmin,
            variables,
          }),
        ).resolves.toEqual(
          expect.objectContaining({
            errors: [new GraphQLError('401 Unauthorized')],
          }),
        )
      })
    })

    describe('authenticated', () => {
      describe('without admin rights', () => {
        beforeAll(async () => {
          user = await userFactoryDrizzle(bibiBloxberg)
          await mutate({
            mutation: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })
        })

        afterAll(async () => {
          await cleanDB()
          resetToken()
        })

        it('returns an error', async () => {
          await expect(
            query({
              query: listTransactionLinksAdmin,
              variables,
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              errors: [new GraphQLError('401 Unauthorized')],
            }),
          )
        })
      })

      describe('with admin rights', () => {
        beforeAll(async () => {
          // admin 'peter@lustig.de' has to exists for 'creationFactory'
          await userFactoryDrizzle(peterLustig)

          user = await userFactoryDrizzle(bibiBloxberg)
          variables.userId = user.id
          variables.pageSize = 25
          // bibi needs GDDs
          const bibisCreation = creations.find((creation) => creation.email === 'bibi@bloxberg.de')

          await creationFactory(bibisCreation!)
          // bibis transaktion links
          const bibisTransaktionLinks = transactionLinks.filter(
            (transactionLink) => transactionLink.email === 'bibi@bloxberg.de',
          )
          for (const bibisTransaktionLink of bibisTransaktionLinks) {
            await transactionLinkFactory(bibisTransaktionLink)
          }

          // admin: only now log in
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
        })

        afterAll(async () => {
          await cleanDB()
          resetToken()
        })

        describe('', () => {
          it('throws error when user does not exists', async () => {
            jest.clearAllMocks()
            await expect(
              mutate({
                mutation: listTransactionLinksAdmin,
                variables: {
                  userId: -1,
                },
              }),
            ).resolves.toMatchObject({
              errors: [new GraphQLError('Could not find requested User')],
            })
          })

          it('logs the error "Could not find requested User"', () => {
            expect(logErrorLogger.error).toHaveBeenCalledWith('Could not find requested User', -1)
          })
        })

        describe('without any filters', () => {
          it('finds 7 open transaction links and no deleted or redeemed', async () => {
            await expect(
              query({
                query: listTransactionLinksAdmin,
                variables,
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                data: {
                  listTransactionLinksAdmin: {
                    count: 7,
                    links: expect.not.arrayContaining([
                      expect.objectContaining({
                        memo: 'Leider wollte niemand meine Gradidos haben :(',
                        createdAt: expect.any(String),
                      }),
                      expect.objectContaining({
                        memo: 'Kein Trick, keine Zauberrei,\n bei Gradidio sei dabei!',
                        deletedAt: expect.any(String),
                      }),
                    ]),
                  },
                },
              }),
            )
          })
        })

        describe('all filters are null', () => {
          it('finds 7 open transaction links and no deleted or redeemed', async () => {
            await expect(
              query({
                query: listTransactionLinksAdmin,
                variables: {
                  ...variables,
                  filters: {
                    withDeleted: null,
                    withExpired: null,
                    withRedeemed: null,
                  },
                },
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                data: {
                  listTransactionLinksAdmin: {
                    count: 7,
                    links: expect.not.arrayContaining([
                      expect.objectContaining({
                        memo: 'Leider wollte niemand meine Gradidos haben :(',
                        createdAt: expect.any(String),
                      }),
                      expect.objectContaining({
                        memo: 'Da habe ich mich wohl etwas übernommen.',
                        deletedAt: expect.any(String),
                      }),
                    ]),
                  },
                },
              }),
            )
          })
        })

        describe('filter with deleted', () => {
          it('finds 7 open transaction links, 1 deleted, and no redeemed', async () => {
            await expect(
              query({
                query: listTransactionLinksAdmin,
                variables: {
                  ...variables,
                  filters: {
                    withDeleted: true,
                  },
                },
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                data: {
                  listTransactionLinksAdmin: {
                    count: 8,
                    links: expect.arrayContaining([
                      expect.not.objectContaining({
                        memo: 'Leider wollte niemand meine Gradidos haben :(',
                        createdAt: expect.any(String),
                      }),
                      expect.objectContaining({
                        memo: 'Da habe ich mich wohl etwas übernommen.',
                        deletedAt: expect.any(String),
                      }),
                    ]),
                  },
                },
              }),
            )
          })
        })

        describe('filter by expired', () => {
          it('finds 6 open transaction links, 1 expired, and no redeemed', async () => {
            await expect(
              query({
                query: listTransactionLinksAdmin,
                variables: {
                  ...variables,
                  filters: {
                    withExpired: true,
                  },
                },
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                data: {
                  listTransactionLinksAdmin: {
                    count: 7,
                    links: expect.arrayContaining([
                      expect.objectContaining({
                        memo: 'Leider wollte niemand meine Gradidos haben :(',
                        createdAt: expect.any(String),
                      }),
                      expect.not.objectContaining({
                        memo: 'Da habe ich mich wohl etwas übernommen.',
                        deletedAt: expect.any(String),
                      }),
                    ]),
                  },
                },
              }),
            )
          })
        })

        // TODO: works not as expected, because 'redeemedAt' and 'redeemedBy' have to be added to the transaktion link factory

        describe.skip('filter by redeemed', () => {
          it('finds 7 open transaction links, 1 deleted, and no redeemed', async () => {
            await expect(
              query({
                query: listTransactionLinksAdmin,
                variables: {
                  ...variables,
                  filters: {
                    withDeleted: null,
                    withExpired: null,
                    withRedeemed: true,
                  },
                },
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                data: {
                  listTransactionLinksAdmin: {
                    count: 7,
                    links: expect.arrayContaining([
                      expect.not.objectContaining({
                        memo: 'Leider wollte niemand meine Gradidos haben :(',
                        createdAt: expect.any(String),
                      }),
                      expect.objectContaining({
                        memo: 'Yeah, eingelöst!',
                        redeemedAt: expect.any(String),
                        redeemedBy: expect.any(Number),
                      }),
                      expect.not.objectContaining({
                        memo: 'Da habe ich mich wohl etwas übernommen.',
                        deletedAt: expect.any(String),
                      }),
                    ]),
                  },
                },
              }),
            )
          })
        })
      })
    })
  })

  describe('transactionLinkCode', () => {
    const date = new Date()

    it('returns a string of length 24', () => {
      expect(transactionLinkCode(date)).toHaveLength(24)
    })

    it('returns a string that ends with the hex value of date', () => {
      const regexp = new RegExp(date.getTime().toString(16) + '$')
      expect(transactionLinkCode(date)).toEqual(expect.stringMatching(regexp))
    })
  })
})
