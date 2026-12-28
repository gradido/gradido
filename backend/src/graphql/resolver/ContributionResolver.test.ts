import { ContributionMessageType } from '@enum/ContributionMessageType'
import { ContributionStatus } from '@enum/ContributionStatus'
import { Order } from '@enum/Order'
import { UserContactType } from '@enum/UserContactType'
import {
  ApolloServerTestClient,
  cleanDB,
  contributionDateFormatter,
  resetToken,
  testEnvironment,
} from '@test/helpers'
import { getLogger } from 'config-schema/test/testSetup'
import {
  sendContributionChangedByModeratorEmail,
  sendContributionConfirmedEmail,
  sendContributionDeletedEmail,
  sendContributionDeniedEmail,
} from 'core'
import {
  AppDatabase,
  Contribution,
  CreationInterface,
  creationFactory,
  Event as DbEvent,
  Transaction as DbTransaction,
  EventType,
  User,
  UserContact,
} from 'database'
import { GraphQLError } from 'graphql'
import { getLogger as originalGetLogger } from 'log4js'
import { GradidoUnit, getFirstDayOfPreviousNMonth, OptInType } from 'shared'
import { Equal, IsNull, Not } from 'typeorm'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { creations } from '@/seeds/creation/index'
import { userFactory } from '@/seeds/factory/user'
import {
  adminCreateContribution,
  adminCreateContributionMessage,
  adminDeleteContribution,
  adminUpdateContribution,
  confirmContribution,
  createContribution,
  deleteContribution,
  denyContribution,
  login,
  logout,
  updateContribution,
} from '@/seeds/graphql/mutations'
import {
  adminListContributionIds,
  adminListContributions,
  adminListContributionsMemberOnMap,
  contributionById,
  listAllContributions,
  listContributions,
} from '@/seeds/graphql/queries'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'
import { garrickOllivander } from '@/seeds/users/garrick-ollivander'
import { peterLustig } from '@/seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '@/seeds/users/raeuber-hotzenplotz'
import { stephenHawking } from '@/seeds/users/stephen-hawking'
import { findContributions } from './util/findContributions'
import { Location2Point } from './util/Location2Point'

// Passes every call through - the tests only read which relations the list asked for.
jest.mock('./util/findContributions', () => {
  const originalModule = jest.requireActual('./util/findContributions')
  return {
    __esModule: true,
    ...originalModule,
    findContributions: jest.fn(originalModule.findContributions),
  }
})

jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendContributionChangedByModeratorEmail: jest.fn(),
    sendContributionDeniedEmail: jest.fn(),
    sendContributionConfirmedEmail: jest.fn(),
    sendContributionDeletedEmail: jest.fn(),
    sendEmailTranslated: jest.fn(),
  }
})

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.server.LogError`)

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let db: AppDatabase
let testEnv: {
  mutate: ApolloServerTestClient['mutate']
  query: ApolloServerTestClient['query']
  db: AppDatabase
}
let creation: Contribution | null
// `creation` is read like the entity the rest of this file loads it as.
const filedCreation = async (data: CreationInterface): Promise<Contribution> =>
  Contribution.findOneByOrFail({ id: (await creationFactory(data)).id })
let admin: User
let pendingContribution: any
let inProgressContribution: any
let contributionToConfirm: any
let contributionToDeny: any
let contributionToDelete: any
let bibiCreatedContribution: { id: number }

beforeAll(async () => {
  testEnv = await testEnvironment(originalGetLogger('apollo'))
  mutate = testEnv.mutate
  query = testEnv.query
  db = testEnv.db
  await cleanDB()
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

describe('ContributionResolver', () => {
  let bibi: any

  beforeAll(async () => {
    bibi = await userFactory(testEnv, bibiBloxberg)
    admin = await userFactory(testEnv, peterLustig)
    await userFactory(testEnv, raeuberHotzenplotz)
    const bibisCreation = creations.find((creation) => creation.email === 'bibi@bloxberg.de')

    bibiCreatedContribution = await creationFactory(bibisCreation!)
    await mutate({
      mutation: login,
      variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
    })
    pendingContribution = await mutate({
      mutation: createContribution,
      variables: {
        amount: '100',
        memo: 'Test PENDING contribution',
        contributionDate: new Date().toString(),
      },
    })
    inProgressContribution = await mutate({
      mutation: createContribution,
      variables: {
        amount: '100',
        memo: 'Test IN_PROGRESS contribution',
        contributionDate: new Date().toString(),
      },
    })
    contributionToConfirm = await mutate({
      mutation: createContribution,
      variables: {
        amount: '100',
        memo: 'Test contribution to confirm',
        contributionDate: new Date().toString(),
      },
    })
    contributionToDeny = await mutate({
      mutation: createContribution,
      variables: {
        amount: '100',
        memo: 'Test contribution to deny',
        contributionDate: new Date().toString(),
      },
    })
    contributionToDelete = await mutate({
      mutation: createContribution,
      variables: {
        amount: '100',
        memo: 'Test contribution to delete',
        contributionDate: new Date().toString(),
      },
    })
    await mutate({
      mutation: login,
      variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
    })
    await mutate({
      mutation: adminCreateContributionMessage,
      variables: {
        contributionId: inProgressContribution.data.createContribution.id,
        message: 'Test message to IN_PROGRESS contribution',
      },
    })
    await mutate({
      mutation: adminCreateContributionMessage,
      variables: {
        contributionId: pendingContribution.data.createContribution.id,
        message: 'Test moderator message',
        messageType: ContributionMessageType.MODERATOR,
      },
    })
    await mutate({
      mutation: logout,
    })
    resetToken()
  })

  afterAll(async () => {
    await cleanDB()
    resetToken()
  })

  describe('createContribution', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        const { errors: errorObjects } = await mutate({
          mutation: createContribution,
          variables: { amount: '100', memo: 'Test Contribution', contributionDate: 'not-valid' },
        })

        expect(errorObjects).toEqual([new GraphQLError('401 Unauthorized')])
      })
    })

    describe('authenticated with valid user', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      describe('input not valid', () => {
        it('throws error when memo length smaller than 5 chars', async () => {
          jest.clearAllMocks()
          const date = new Date()

          const { errors: errorObjects } = await mutate({
            mutation: createContribution,
            variables: {
              amount: '100',
              memo: 'Test',
              contributionDate: date.toString(),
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

        it('throws error when memo length greater than 512 chars', async () => {
          jest.clearAllMocks()
          const date = new Date()
          const { errors: errorObjects } = await mutate({
            mutation: createContribution,
            variables: {
              amount: '100',
              memo: 'Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test',
              contributionDate: date.toString(),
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

        it('throws error when creationDate not-valid', async () => {
          jest.clearAllMocks()
          const { errors: errorObjects } = await mutate({
            mutation: createContribution,
            variables: {
              amount: '100',
              memo: 'Test env contribution',
              contributionDate: 'not-valid',
            },
          })
          expect(errorObjects).toMatchObject([
            {
              message: 'Argument Validation Error',
              extensions: {
                validationErrors: [
                  {
                    property: 'contributionDate',
                    constraints: {
                      isValidDateString:
                        'contributionDate must be a valid date string, contributionDate',
                    },
                  },
                ],
              },
            },
          ])
        })

        it('throws error when creationDate 3 month behind', async () => {
          jest.clearAllMocks()
          const date = getFirstDayOfPreviousNMonth(new Date(), 3)
          const { errors: errorObjects } = await mutate({
            mutation: createContribution,
            variables: {
              amount: '100',
              memo: 'Test env contribution',
              contributionDate: date.toString(),
            },
          })
          expect(errorObjects).toEqual([
            new GraphQLError('No information for available creations for the given date'),
          ])
        })

        it('logs the error "No information for available creations for the given date" again', () => {
          expect(logger.error).toHaveBeenCalledWith(
            'No information for available creations for the given date',
            expect.any(Date),
          )
        })
      })

      describe('valid input', () => {
        it('creates contribution', () => {
          expect(pendingContribution.data.createContribution).toMatchObject({
            id: expect.any(Number),
            amount: '100',
            memo: 'Test PENDING contribution',
          })
        })

        it('stores the CONTRIBUTION_CREATE event in the database', async () => {
          await expect(DbEvent.find()).resolves.toContainEqual(
            expect.objectContaining({
              type: EventType.CONTRIBUTION_CREATE,
              affectedUserId: bibi.id,
              actingUserId: bibi.id,
              involvedContributionId: pendingContribution.data.createContribution.id,
              amount: GradidoUnit.fromNumber(100),
            }),
          )
        })
      })
    })
  })

  describe('updateContribution', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        const { errors: errorObjects } = await mutate({
          mutation: updateContribution,
          variables: {
            contributionId: 1,
            amount: '100',
            memo: 'Test Contribution',
            contributionDate: 'not-valid',
          },
        })
        expect(errorObjects).toEqual([new GraphQLError('401 Unauthorized')])
      })
    })

    describe('authenticated', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      describe('Memo length smaller than 5 chars', () => {
        it('throws error', async () => {
          jest.clearAllMocks()
          const date = new Date()
          const { errors: errorObjects } = await mutate({
            mutation: updateContribution,
            variables: {
              contributionId: pendingContribution.data.createContribution.id,
              amount: '100',
              memo: 'Test',
              contributionDate: date.toString(),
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
      })

      describe('Memo length greater than 512 chars', () => {
        it('throws error', async () => {
          jest.clearAllMocks()
          const date = new Date()
          const { errors: errorObjects } = await mutate({
            mutation: updateContribution,
            variables: {
              contributionId: pendingContribution.data.createContribution.id,
              amount: '100',
              memo: 'Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test Test',
              contributionDate: date.toString(),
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
      })

      describe('wrong contribution id', () => {
        it('throws an error', async () => {
          jest.clearAllMocks()
          await expect(
            mutate({
              mutation: updateContribution,
              variables: {
                contributionId: -1,
                amount: '100',
                memo: 'Test env contribution',
                contributionDate: new Date().toString(),
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              errors: [new GraphQLError('Contribution not found')],
            }),
          )
        })

        it('logs the error "Contribution not found"', () => {
          expect(logger.error).toHaveBeenCalledWith('Contribution not found', -1)
        })
      })

      describe('wrong user tries to update the contribution', () => {
        beforeAll(async () => {
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
        })

        it('throws an error', async () => {
          jest.clearAllMocks()
          const { errors: errorObjects } = await mutate({
            mutation: updateContribution,
            variables: {
              contributionId: pendingContribution.data.createContribution.id,
              amount: '10',
              memo: 'Test env contribution',
              contributionDate: new Date().toString(),
            },
          })
          expect(errorObjects).toEqual([
            new GraphQLError('Can not update contribution of another user'),
          ])
        })

        it('logs the error "Can not update contribution of another user"', () => {
          expect(logger.error).toHaveBeenCalledWith(
            'Can not update contribution of another user',
            expect.any(Object),
            expect.any(Number),
          )
        })
      })

      describe('admin tries to update a user contribution', () => {
        beforeAll(async () => {
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
        })

        describe('contribution has wrong status', () => {
          beforeAll(async () => {
            const contribution = await Contribution.findOneOrFail({
              where: { id: pendingContribution.data.createContribution.id },
            })
            contribution.contributionStatus = ContributionStatus.DELETED
            await contribution.save()
            await mutate({
              mutation: login,
              variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
            })
          })

          afterAll(async () => {
            const contribution = await Contribution.findOneOrFail({
              where: { id: pendingContribution.data.createContribution.id },
            })
            contribution.contributionStatus = ContributionStatus.PENDING
            await contribution.save()
          })

          it('throws an error', async () => {
            jest.clearAllMocks()
            await expect(
              mutate({
                mutation: updateContribution,
                variables: {
                  contributionId: pendingContribution.data.createContribution.id,
                  amount: '10',
                  memo: 'Test env contribution',
                  contributionDate: new Date().toString(),
                },
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                errors: [new GraphQLError('Contribution can not be updated due to status')],
              }),
            )
          })

          it('logs the error "Contribution can not be updated due to status"', () => {
            expect(logger.error).toHaveBeenCalledWith(
              'Contribution can not be updated due to status',
              ContributionStatus.DELETED,
            )
          })
        })
      })

      describe('update too much so that the limit is exceeded', () => {
        beforeAll(async () => {
          await mutate({
            mutation: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })
        })

        it('throws an error', async () => {
          jest.clearAllMocks()
          const { errors: errorObjects } = await mutate({
            mutation: updateContribution,
            variables: {
              contributionId: pendingContribution.data.createContribution.id,
              amount: '1019',
              memo: 'Test env contribution',
              contributionDate: new Date().toString(),
            },
          })
          expect(errorObjects).toEqual([
            new GraphQLError(
              'The amount to be created exceeds the amount still available for this month',
            ),
          ])
        })

        it('logs the error "The amount to be created exceeds the amount still available for this month"', () => {
          expect(logger.error).toHaveBeenCalledWith(
            'The amount to be created exceeds the amount still available for this month',
            GradidoUnit.fromNumber(1019),
            GradidoUnit.fromNumber(600),
          )
        })
      })

      describe('update creation to a date that is older than 3 months', () => {
        it('throws an error', async () => {
          jest.clearAllMocks()
          const date = getFirstDayOfPreviousNMonth(new Date(), 3)
          const { errors: errorObjects } = await mutate({
            mutation: updateContribution,
            variables: {
              contributionId: pendingContribution.data.createContribution.id,
              amount: '10',
              memo: 'Test env contribution',
              contributionDate: date.toString(),
            },
          })
          expect(errorObjects).toEqual([
            new GraphQLError('Month of contribution can not be changed'),
          ])
        })

        it('logs the error "Month of contribution can not be changed"', () => {
          expect(logger.error).toHaveBeenCalledWith('Month of contribution can not be changed')
        })
      })

      describe('valid input', () => {
        it('updates contribution', async () => {
          const {
            data: { updateContribution: contribution },
          } = await mutate({
            mutation: updateContribution,
            variables: {
              contributionId: pendingContribution.data.createContribution.id,
              amount: '10',
              memo: 'Test PENDING contribution update',
              contributionDate: new Date().toString(),
            },
          })
          expect(contribution).toMatchObject({
            id: pendingContribution.data.createContribution.id,
            amount: '10',
            memo: 'Test PENDING contribution update',
          })
        })

        it('stores the CONTRIBUTION_UPDATE event in the database', async () => {
          await query({
            query: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })

          await expect(DbEvent.find()).resolves.toContainEqual(
            expect.objectContaining({
              type: EventType.CONTRIBUTION_UPDATE,
              affectedUserId: bibi.id,
              actingUserId: bibi.id,
              involvedContributionId: pendingContribution.data.createContribution.id,
              amount: GradidoUnit.fromNumber(10),
            }),
          )
        })
      })
    })
  })

  describe('denyContribution', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        const { errors: errorObjects } = await mutate({
          mutation: denyContribution,
          variables: {
            id: 1,
          },
        })
        expect(errorObjects).toEqual([new GraphQLError('401 Unauthorized')])
      })
    })

    describe('authenticated without admin rights', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      it('returns an error', async () => {
        const { errors: errorObjects } = await mutate({
          mutation: denyContribution,
          variables: {
            id: 1,
          },
        })
        expect(errorObjects).toEqual([new GraphQLError('401 Unauthorized')])
      })
    })

    describe('authenticated with admin rights', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      describe('wrong contribution id', () => {
        it('throws an error', async () => {
          jest.clearAllMocks()
          const { errors: errorObjects } = await mutate({
            mutation: denyContribution,
            variables: {
              id: -1,
            },
          })
          expect(errorObjects).toEqual([new GraphQLError('Contribution not found')])
        })

        it('logs the error "Contribution not found"', () => {
          expect(logger.error).toHaveBeenCalledWith('Contribution not found', -1)
        })
      })

      describe('deny contribution that is already confirmed', () => {
        let contribution: any
        it('throws an error', async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'raeuber@hotzenplotz.de', password: 'Aa12345_' },
          })

          contribution = await mutate({
            mutation: createContribution,
            variables: {
              amount: '166',
              memo: 'Whatever contribution',
              contributionDate: new Date().toString(),
            },
          })

          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })

          await mutate({
            mutation: confirmContribution,
            variables: {
              id: contribution.data.createContribution.id,
            },
          })

          const { errors: errorObjects } = await mutate({
            mutation: denyContribution,
            variables: {
              id: contribution.data.createContribution.id,
            },
          })
          expect(errorObjects).toEqual([new GraphQLError('Contribution not found')])
        })

        it('logs the error "Contribution not found"', () => {
          expect(logger.error).toHaveBeenCalledWith('Contribution not found', expect.any(Number))
        })
      })

      describe('deny contribution that is already deleted', () => {
        let contribution: any

        it('throws an error', async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'raeuber@hotzenplotz.de', password: 'Aa12345_' },
          })

          contribution = await mutate({
            mutation: createContribution,
            variables: {
              amount: '166',
              memo: 'Whatever contribution',
              contributionDate: new Date().toString(),
            },
          })

          await mutate({
            mutation: deleteContribution,
            variables: {
              id: contribution.data.createContribution.id,
            },
          })

          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })

          const { errors: errorObjects } = await mutate({
            mutation: denyContribution,
            variables: {
              id: contribution.data.createContribution.id,
            },
          })
          expect(errorObjects).toEqual([new GraphQLError('Contribution not found')])
        })

        it('logs the error "Contribution not found"', () => {
          expect(logger.error).toHaveBeenCalledWith(`Contribution not found`, expect.any(Number))
        })
      })

      describe('deny contribution that is already denied', () => {
        let contribution: any

        it('throws an error', async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'raeuber@hotzenplotz.de', password: 'Aa12345_' },
          })

          contribution = await mutate({
            mutation: createContribution,
            variables: {
              amount: '166',
              memo: 'Whatever contribution',
              contributionDate: new Date().toString(),
            },
          })

          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })

          await mutate({
            mutation: denyContribution,
            variables: {
              id: contribution.data.createContribution.id,
            },
          })

          const { errors: errorObjects } = await mutate({
            mutation: denyContribution,
            variables: {
              id: contribution.data.createContribution.id,
            },
          })
          expect(errorObjects).toEqual([new GraphQLError('Contribution not found')])
        })

        it('logs the error "Contribution not found"', () => {
          expect(logger.error).toHaveBeenCalledWith(`Contribution not found`, expect.any(Number))
        })
      })

      describe('valid input', () => {
        it('deny contribution', async () => {
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
          const {
            data: { denyContribution: isDenied },
          } = await mutate({
            mutation: denyContribution,
            variables: {
              id: contributionToDeny.data.createContribution.id,
            },
          })
          expect(isDenied).toBe(true)
        })

        it('stores the ADMIN_CONTRIBUTION_DENY event in the database', async () => {
          await expect(DbEvent.find()).resolves.toContainEqual(
            expect.objectContaining({
              type: EventType.ADMIN_CONTRIBUTION_DENY,
              affectedUserId: bibi.id,
              actingUserId: admin.id,
              involvedContributionId: contributionToDeny.data.createContribution.id,
              amount: GradidoUnit.fromNumber(100),
            }),
          )
        })

        it('calls sendContributionDeniedEmail', () => {
          expect(sendContributionDeniedEmail).toHaveBeenCalledWith({
            firstName: 'Bibi',
            lastName: 'Bloxberg',
            email: 'bibi@bloxberg.de',
            language: 'de',
            senderAlias: admin.alias,
            contributionMemo: 'Test contribution to deny',
            contributionFrontendLink: `${CONFIG.COMMUNITY_URL}/contributions/own-contributions/1#contributionListItem-${contributionToDeny.data.createContribution.id}`,
          })
        })
      })
    })
  })

  describe('deleteContribution', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        const { errors: errorObjects } = await mutate({
          mutation: deleteContribution,
          variables: {
            id: -1,
          },
        })
        expect(errorObjects).toEqual([new GraphQLError('401 Unauthorized')])
      })
    })

    describe('authenticated', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      describe('wrong contribution id', () => {
        it('returns an error', async () => {
          jest.clearAllMocks()
          const { errors: errorObjects } = await mutate({
            mutation: deleteContribution,
            variables: {
              id: -1,
            },
          })
          expect(errorObjects).toEqual([new GraphQLError('Contribution not found')])
        })

        it('logs the error "Contribution not found"', () => {
          expect(logger.error).toHaveBeenCalledWith('Contribution not found', expect.any(Number))
        })
      })

      describe('other user sends a deleteContribution', () => {
        beforeAll(async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
        })

        afterAll(() => {
          resetToken()
        })

        it('returns an error', async () => {
          const { errors: errorObjects } = await mutate({
            mutation: deleteContribution,
            variables: {
              id: contributionToDelete.data.createContribution.id,
            },
          })
          expect(errorObjects).toEqual([
            new GraphQLError('Can not delete contribution of another user'),
          ])
        })

        it('logs the error "Can not delete contribution of another user"', () => {
          expect(logger.error).toHaveBeenCalledWith(
            'Can not delete contribution of another user',
            expect.any(Contribution),
            expect.any(Number),
          )
        })
      })

      describe('User deletes own contribution', () => {
        beforeAll(async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })
        })

        afterAll(() => {
          resetToken()
        })

        it('deletes successfully', async () => {
          const {
            data: { deleteContribution: isDenied },
          } = await mutate({
            mutation: deleteContribution,
            variables: {
              id: contributionToDelete.data.createContribution.id,
            },
          })
          expect(isDenied).toBe(true)
        })

        it('stores the CONTRIBUTION_DELETE event in the database', async () => {
          await expect(DbEvent.find()).resolves.toContainEqual(
            expect.objectContaining({
              type: EventType.CONTRIBUTION_DELETE,
              affectedUserId: bibi.id,
              actingUserId: bibi.id,
              involvedContributionId: contributionToDelete.data.createContribution.id,
              amount: GradidoUnit.fromNumber(100),
            }),
          )
        })
      })

      describe('User deletes already confirmed contribution', () => {
        it('throws an error', async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
          await mutate({
            mutation: confirmContribution,
            variables: {
              id: contributionToConfirm.data.createContribution.id,
            },
          })
          await mutate({
            mutation: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })
          const { errors: errorObjects } = await mutate({
            mutation: deleteContribution,
            variables: {
              id: contributionToConfirm.data.createContribution.id,
            },
          })
          expect(errorObjects).toEqual([
            new GraphQLError('A confirmed contribution can not be deleted'),
          ])
        })

        it('logs the error "A confirmed contribution can not be deleted"', () => {
          expect(logger.error).toHaveBeenCalledWith(
            'A confirmed contribution can not be deleted',
            expect.objectContaining({ contributionStatus: 'CONFIRMED' }),
          )
        })
      })
    })
  })

  describe('listContributions', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        const { errors: errorObjects } = await query({
          query: listContributions,
          variables: {
            pagination: {
              currentPage: 1,
              pageSize: 25,
              order: 'DESC',
            },
          },
        })
        expect(errorObjects).toEqual([new GraphQLError('401 Unauthorized')])
      })
    })

    describe('authenticated', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      describe('no status filter', () => {
        it('returns creations', async () => {
          const {
            data: { listContributions: contributionListResult },
          } = await query({
            query: listContributions,
            variables: {
              pagination: {
                currentPage: 1,
                pageSize: 25,
                order: 'DESC',
              },
            },
          })
          expect(contributionListResult).toMatchObject({
            contributionCount: 6,
            contributionList: expect.arrayContaining([
              expect.objectContaining({
                amount: '100',
                id: contributionToConfirm.data.createContribution.id,
                memo: 'Test contribution to confirm',
                messagesCount: 0,
              }),
              expect.objectContaining({
                id: pendingContribution.data.createContribution.id,
                memo: 'Test PENDING contribution update',
                amount: '10',
                messagesCount: 1,
                // ⛔ The thread arrives HERE, embedded in the contribution -- this is the
                // query the wallet's contribution page uses, and the one that has to carry
                // what a face needs: who wrote it, and when they last changed the picture
                // they show. `null` for the date because nobody in the seeds has a picture;
                // what is measured is that the field is filled in at all on this path.
                messages: expect.arrayContaining([
                  expect.objectContaining({
                    userAlias: expect.any(String),
                    userGradidoID: expect.any(String),
                    userAvatarUpdatedAt: null,
                  }),
                ]),
              }),
              expect.objectContaining({
                id: contributionToDeny.data.createContribution.id,
                memo: 'Test contribution to deny',
                amount: '100',
                messagesCount: 0,
              }),
              expect.objectContaining({
                id: contributionToDelete.data.createContribution.id,
                memo: 'Test contribution to delete',
                amount: '100',
                messagesCount: 0,
              }),
              expect.objectContaining({
                id: inProgressContribution.data.createContribution.id,
                memo: 'Test IN_PROGRESS contribution',
                amount: '100',
                messagesCount: 1,
              }),
              expect.objectContaining({
                id: bibiCreatedContribution.id,
                memo: 'Herzlich Willkommen bei Gradido!',
                amount: '1000',
                messagesCount: 0,
              }),
            ]),
          })
          expect(contributionListResult.contributionList).toHaveLength(6)
        })
      })
    })
  })

  describe('listAllContribution', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        const { errors: errorObjects } = await query({
          query: listAllContributions,
          variables: {
            pagination: {
              currentPage: 1,
              pageSize: 25,
              order: 'DESC',
            },
          },
        })
        expect(errorObjects).toEqual([new GraphQLError('401 Unauthorized')])
      })
    })

    describe('authenticated', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      it('returns all contributions without statusFilter', async () => {
        const {
          data: { listAllContributions: contributionListObject },
        } = await query({
          query: listAllContributions,
          variables: {
            pagination: {
              currentPage: 1,
              pageSize: 25,
              order: 'DESC',
            },
          },
        })
        expect(contributionListObject).toMatchObject({
          contributionCount: 7,
          contributionList: expect.arrayContaining([
            expect.not.objectContaining({
              contributionStatus: 'DELETED',
            }),
            expect.objectContaining({
              amount: '100',
              contributionStatus: 'CONFIRMED',
              id: contributionToConfirm.data.createContribution.id,
              memo: 'Test contribution to confirm',
              messagesCount: 0,
            }),
            expect.objectContaining({
              id: pendingContribution.data.createContribution.id,
              contributionStatus: 'PENDING',
              memo: 'Test PENDING contribution update',
              amount: '10',
              messagesCount: 0,
            }),
            expect.objectContaining({
              id: contributionToDeny.data.createContribution.id,
              contributionStatus: 'DENIED',
              memo: 'Test contribution to deny',
              amount: '100',
              messagesCount: 0,
            }),
            expect.objectContaining({
              id: inProgressContribution.data.createContribution.id,
              contributionStatus: 'IN_PROGRESS',
              memo: 'Test IN_PROGRESS contribution',
              amount: '100',
              messagesCount: 0,
            }),
            expect.objectContaining({
              id: bibiCreatedContribution.id,
              contributionStatus: 'CONFIRMED',
              memo: 'Herzlich Willkommen bei Gradido!',
              amount: '1000',
              messagesCount: 0,
            }),
            expect.objectContaining({
              id: expect.any(Number),
              contributionStatus: 'CONFIRMED',
              memo: 'Whatever contribution',
              amount: '166',
              messagesCount: 0,
            }),
            expect.objectContaining({
              id: expect.any(Number),
              contributionStatus: 'DENIED',
              memo: 'Whatever contribution',
              amount: '166',
              messagesCount: 0,
            }),
          ]),
        })
        expect(contributionListObject.contributionList).toHaveLength(7)
      })

      it('returns no person, even though the query asks for one', async () => {
        // Data protection: the community list is open to every member and shows denied
        // contributions too, so it carries deeds without their author. The query above
        // requests `user { firstName lastName }` on purpose — the answer must still be
        // empty, which is what makes this a guarantee of the API and not of our own list.
        const {
          data: { listAllContributions: contributionListObject },
        } = await query({
          query: listAllContributions,
          variables: {
            pagination: {
              currentPage: 1,
              pageSize: 25,
              order: 'DESC',
            },
          },
        })
        expect(contributionListObject.contributionList.length).toBeGreaterThan(0)
        for (const contribution of contributionListObject.contributionList) {
          expect(contribution.user).toBeNull()
        }
      })
    })
  })

  describe('contributions', () => {
    const variables = {
      email: 'bibi@bloxberg.de',
      amount: '2000',
      memo: 'Aktives Grundeinkommen',
      creationDate: 'not-valid',
    }

    describe('unauthenticated', () => {
      describe('adminCreateContribution', () => {
        it('returns an error', async () => {
          await expect(mutate({ mutation: adminCreateContribution, variables })).resolves.toEqual(
            expect.objectContaining({
              errors: [new GraphQLError('401 Unauthorized')],
            }),
          )
        })
      })

      describe('adminUpdateContribution', () => {
        it('returns an error', async () => {
          await expect(
            mutate({
              mutation: adminUpdateContribution,
              variables: {
                id: 1,
                amount: '300',
                memo: 'Danke Bibi!',
                creationDate: contributionDateFormatter(new Date()),
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              errors: [new GraphQLError('401 Unauthorized')],
            }),
          )
        })
      })

      describe('adminDeleteContribution', () => {
        it('returns an error', async () => {
          await expect(
            mutate({
              mutation: adminDeleteContribution,
              variables: {
                id: 1,
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              errors: [new GraphQLError('401 Unauthorized')],
            }),
          )
        })
      })

      describe('confirmContribution', () => {
        it('returns an error', async () => {
          await expect(
            mutate({
              mutation: confirmContribution,
              variables: {
                id: 1,
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              errors: [new GraphQLError('401 Unauthorized')],
            }),
          )
        })
      })
    })

    describe('authenticated', () => {
      describe('without admin rights', () => {
        beforeAll(async () => {
          await mutate({
            mutation: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })
        })

        afterAll(() => {
          resetToken()
        })

        describe('adminCreateContribution', () => {
          it('returns an error', async () => {
            await expect(mutate({ mutation: adminCreateContribution, variables })).resolves.toEqual(
              expect.objectContaining({
                errors: [new GraphQLError('401 Unauthorized')],
              }),
            )
          })
        })

        describe('adminUpdateContribution', () => {
          it('returns an error', async () => {
            await expect(
              mutate({
                mutation: adminUpdateContribution,
                variables: {
                  id: 1,
                  amount: '300',
                  memo: 'Danke Bibi!',
                  creationDate: contributionDateFormatter(new Date()),
                },
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                errors: [new GraphQLError('401 Unauthorized')],
              }),
            )
          })
        })

        describe('adminDeleteContribution', () => {
          it('returns an error', async () => {
            await expect(
              mutate({
                mutation: adminDeleteContribution,
                variables: {
                  id: 1,
                },
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                errors: [new GraphQLError('401 Unauthorized')],
              }),
            )
          })
        })

        describe('confirmContribution', () => {
          it('returns an error', async () => {
            await expect(
              mutate({
                mutation: confirmContribution,
                variables: {
                  id: 1,
                },
              }),
            ).resolves.toEqual(
              expect.objectContaining({
                errors: [new GraphQLError('401 Unauthorized')],
              }),
            )
          })
        })
      })

      describe('with admin rights', () => {
        beforeAll(async () => {
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
        })

        afterAll(() => {
          resetToken()
        })

        describe('adminCreateContribution', () => {
          const now = new Date()

          beforeAll(async () => {
            await mutate({
              mutation: adminCreateContribution,
              variables: {
                email: 'peter@lustig.de',
                amount: '400',
                memo: 'Herzlich Willkommen bei Gradido!',
                creationDate: contributionDateFormatter(
                  new Date(now.getFullYear(), now.getMonth() - 1, 1),
                ),
              },
            })
            creation = await Contribution.findOneOrFail({
              where: {
                memo: 'Herzlich Willkommen bei Gradido!',
                amount: Equal(GradidoUnit.fromString('400')),
              },
            })
          })

          describe('user to create for does not exist', () => {
            it('throws an error', async () => {
              jest.clearAllMocks()
              variables.email = 'some@fake.email'
              variables.creationDate = contributionDateFormatter(
                new Date(now.getFullYear(), now.getMonth() - 1, 1),
              )
              await expect(
                mutate({ mutation: adminCreateContribution, variables }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [new GraphQLError('Could not find user')],
                }),
              )
            })

            it('logs the error "Could not find user"', () => {
              expect(logger.error).toHaveBeenCalledWith('Could not find user', 'some@fake.email')
            })
          })

          describe('user to create for is deleted', () => {
            beforeAll(async () => {
              await userFactory(testEnv, stephenHawking)
              variables.email = 'stephen@hawking.uk'
              variables.creationDate = contributionDateFormatter(
                new Date(now.getFullYear(), now.getMonth() - 1, 1),
              )
            })

            it('throws an error', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({ mutation: adminCreateContribution, variables }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [
                    new GraphQLError('Cannot create contribution since the user was deleted'),
                  ],
                }),
              )
            })

            it('logs the error "Cannot create contribution since the user was deleted"', () => {
              expect(logger.error).toHaveBeenCalledWith(
                'Cannot create contribution since the user was deleted',
                expect.objectContaining({
                  user: expect.objectContaining({
                    deletedAt: new Date('2018-03-14T09:17:52.000Z'),
                  }),
                }),
              )
            })
          })

          describe('user to create for has email not confirmed', () => {
            beforeAll(async () => {
              await userFactory(testEnv, garrickOllivander)
              variables.email = 'garrick@ollivander.com'
              variables.creationDate = contributionDateFormatter(
                new Date(now.getFullYear(), now.getMonth() - 1, 1),
              )
            })

            it('throws an error', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({ mutation: adminCreateContribution, variables }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [
                    new GraphQLError(
                      'Cannot create contribution since the users email is not activated',
                    ),
                  ],
                }),
              )
            })

            it('logs the error "Cannot create contribution since the users email is not activated"', () => {
              expect(logger.error).toHaveBeenCalledWith(
                'Cannot create contribution since the users email is not activated',
                expect.objectContaining({ emailChecked: false }),
              )
            })
          })

          describe('valid user to create for', () => {
            beforeAll(() => {
              variables.email = 'bibi@bloxberg.de'
              variables.creationDate = 'invalid-date'
            })

            describe('date of creation is not a date string', () => {
              it('throws an error', async () => {
                jest.clearAllMocks()
                const { errors: errorObjects } = await mutate({
                  mutation: adminCreateContribution,
                  variables,
                })
                expect(errorObjects).toMatchObject([
                  {
                    message: 'Argument Validation Error',
                    extensions: {
                      validationErrors: [
                        {
                          property: 'creationDate',
                          constraints: {
                            isValidDateString:
                              'creationDate must be a valid date string, creationDate',
                          },
                        },
                      ],
                    },
                  },
                ])
              })
            })

            describe('date of creation is four months ago', () => {
              it('throws an error', async () => {
                jest.clearAllMocks()
                variables.creationDate = contributionDateFormatter(
                  new Date(now.getFullYear(), now.getMonth() - 4, 1),
                )
                await expect(
                  mutate({ mutation: adminCreateContribution, variables }),
                ).resolves.toEqual(
                  expect.objectContaining({
                    errors: [
                      new GraphQLError('No information for available creations for the given date'),
                    ],
                  }),
                )
              })

              it('logs the error "No information for available creations for the given date"', () => {
                expect(logger.error).toHaveBeenCalledWith(
                  'No information for available creations for the given date',
                  new Date(variables.creationDate),
                )
              })
            })

            describe('date of creation is in the future', () => {
              it('throws an error', async () => {
                jest.clearAllMocks()
                variables.creationDate = contributionDateFormatter(
                  new Date(now.getFullYear(), now.getMonth() + 4, 1),
                )
                await expect(
                  mutate({ mutation: adminCreateContribution, variables }),
                ).resolves.toEqual(
                  expect.objectContaining({
                    errors: [
                      new GraphQLError('No information for available creations for the given date'),
                    ],
                  }),
                )
              })

              it('logs the error "No information for available creations for the given date"', () => {
                expect(logger.error).toHaveBeenCalledWith(
                  'No information for available creations for the given date',
                  new Date(variables.creationDate),
                )
              })
            })

            describe('amount of creation is too high', () => {
              it('throws an error', async () => {
                jest.clearAllMocks()
                variables.creationDate = contributionDateFormatter(now)
                await expect(
                  mutate({ mutation: adminCreateContribution, variables }),
                ).resolves.toEqual(
                  expect.objectContaining({
                    errors: [
                      new GraphQLError(
                        'The amount to be created exceeds the amount still available for this month',
                      ),
                    ],
                  }),
                )
              })

              it('logs the error "The amount to be created exceeds the amount still available for this month"', () => {
                expect(logger.error).toHaveBeenCalledWith(
                  'The amount to be created exceeds the amount still available for this month',
                  GradidoUnit.fromNumber(2000),
                  GradidoUnit.fromNumber(790),
                )
              })
            })

            describe('creation is valid', () => {
              it('returns an array of the open creations for the last three months', async () => {
                variables.amount = '200'
                await expect(
                  mutate({ mutation: adminCreateContribution, variables }),
                ).resolves.toEqual(
                  expect.objectContaining({
                    data: {
                      adminCreateContribution: ['1000', '1000', '590'],
                    },
                  }),
                )
              })

              it('stores the ADMIN_CONTRIBUTION_CREATE event in the database', async () => {
                await expect(DbEvent.find()).resolves.toContainEqual(
                  expect.objectContaining({
                    type: EventType.ADMIN_CONTRIBUTION_CREATE,
                    affectedUserId: bibi.id,
                    actingUserId: admin.id,
                    amount: GradidoUnit.fromNumber(200),
                  }),
                )
              })

              describe('user tries to update admin contribution', () => {
                beforeAll(async () => {
                  await mutate({
                    mutation: login,
                    variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
                  })
                })

                afterAll(async () => {
                  await mutate({
                    mutation: login,
                    variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
                  })
                })

                it('logs and throws "Cannot update contribution of moderator" error', async () => {
                  jest.clearAllMocks()
                  const adminContribution = await Contribution.findOne({
                    where: {
                      moderatorId: admin.id,
                      userId: bibi.id,
                    },
                  })
                  await expect(
                    mutate({
                      mutation: updateContribution,
                      variables: {
                        contributionId: adminContribution?.id ?? -1,
                        amount: '100',
                        memo: 'Test Test Test',
                        contributionDate: new Date().toString(),
                      },
                    }),
                  ).resolves.toMatchObject({
                    errors: [new GraphQLError('Cannot update contribution of moderator')],
                  })
                  expect(logger.error).toHaveBeenCalledWith(
                    'Cannot update contribution of moderator',
                    expect.any(Object),
                    bibi.id,
                  )
                })
              })
            })

            describe('second creation surpasses the available amount ', () => {
              it('returns an array of the open creations for the last three months', async () => {
                jest.clearAllMocks()
                variables.amount = '1000'
                await expect(
                  mutate({ mutation: adminCreateContribution, variables }),
                ).resolves.toEqual(
                  expect.objectContaining({
                    errors: [
                      new GraphQLError(
                        'The amount to be created exceeds the amount still available for this month',
                      ),
                    ],
                  }),
                )
              })

              it('logs the error "The amount to be created exceeds the amount still available for this month"', () => {
                expect(logger.error).toHaveBeenCalledWith(
                  'The amount to be created exceeds the amount still available for this month',
                  GradidoUnit.fromNumber(1000),
                  GradidoUnit.fromNumber(590),
                )
              })
            })
          })
        })

        describe('adminUpdateContribution', () => {
          // at this point we have this data in DB:
          // bibi@bloxberg.de: [1000, 1000, 800]
          // peter@lustig.de: [1000, 600, 1000]
          // stephen@hawking.uk: [1000, 1000, 1000] - deleted
          // garrick@ollivander.com: [1000, 1000, 1000] - not activated

          describe('creation does not exist', () => {
            it('throws an error', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({
                  mutation: adminUpdateContribution,
                  variables: {
                    id: 728,
                    amount: '300',
                    memo: 'Danke Bibi!',
                    creationDate: contributionDateFormatter(new Date()),
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [new GraphQLError('Contribution not found')],
                }),
              )
            })

            it('logs the error "Contribution not found"', () => {
              expect(logger.error).toHaveBeenCalledWith('Contribution not found', 728)
            })
          })

          describe('creation update is not valid', () => {
            // as this test has not clearly defined that date, it is a false positive
            it('throws an error', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({
                  mutation: adminUpdateContribution,
                  variables: {
                    id: creation ? creation.id : -1,
                    amount: '1900',
                    memo: 'Danke Peter!',
                    creationDate: creation
                      ? contributionDateFormatter(creation.contributionDate)
                      : contributionDateFormatter(new Date()),
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [
                    new GraphQLError(
                      'The amount to be created exceeds the amount still available for this month',
                    ),
                  ],
                }),
              )
            })

            it('logs the error "The amount to be created exceeds the amount still available for this month"', () => {
              expect(logger.error).toHaveBeenCalledWith(
                'The amount to be created exceeds the amount still available for this month',
                GradidoUnit.fromNumber(1900),
                GradidoUnit.fromNumber(1000),
              )
            })
          })

          describe.skip('creation update is successful changing month', () => {
            // skipped as changing the month is currently disable
            it('returns update creation object', async () => {
              await expect(
                mutate({
                  mutation: adminUpdateContribution,
                  variables: {
                    id: creation?.id,
                    amount: '300',
                    memo: 'Danke Peter!',
                    creationDate: creation
                      ? contributionDateFormatter(creation.contributionDate)
                      : contributionDateFormatter(new Date()),
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  data: {
                    adminUpdateContribution: {
                      date: expect.any(String),
                      memo: 'Danke Peter!',
                      amount: '300',
                    },
                  },
                }),
              )
            })

            it('stores the ADMIN_CONTRIBUTION_UPDATE event in the database', async () => {
              await expect(DbEvent.find()).resolves.toContainEqual(
                expect.objectContaining({
                  type: EventType.ADMIN_CONTRIBUTION_UPDATE,
                  affectedUserId: creation?.userId,
                  actingUserId: admin.id,
                  amount: GradidoUnit.fromNumber(300),
                }),
              )
            })
          })

          describe('creation update is successful without changing month', () => {
            // actually this mutation IS changing the month
            it('returns update creation object', async () => {
              await expect(
                mutate({
                  mutation: adminUpdateContribution,
                  variables: {
                    id: creation?.id,
                    amount: '200',
                    memo: 'Das war leider zu Viel!',
                    creationDate: creation
                      ? contributionDateFormatter(creation.contributionDate)
                      : contributionDateFormatter(new Date()),
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  data: {
                    adminUpdateContribution: {
                      date: expect.any(String),
                      memo: 'Das war leider zu Viel!',
                      amount: '200',
                    },
                  },
                }),
              )
            })

            it('stores the ADMIN_CONTRIBUTION_UPDATE event in the database', async () => {
              await expect(DbEvent.find()).resolves.toContainEqual(
                expect.objectContaining({
                  type: EventType.ADMIN_CONTRIBUTION_UPDATE,
                  affectedUserId: creation?.userId,
                  actingUserId: admin.id,
                  amount: GradidoUnit.fromNumber(200),
                }),
              )
            })
          })

          describe('contribution a member handed in', () => {
            let contribution: Contribution
            const changesMemo = () =>
              mutate({
                mutation: adminUpdateContribution,
                variables: {
                  id: contribution.id,
                  amount: '10',
                  memo: 'Von der Moderation geaendert',
                  creationDate: contributionDateFormatter(contribution.contributionDate),
                },
              })

            beforeEach(async () => {
              jest.clearAllMocks()
              contribution = await filedCreation({
                email: 'bibi@bloxberg.de',
                amount: 10,
                memo: 'Vom Mitglied eingereicht',
                contributionDate: contributionDateFormatter(new Date()),
              })
              // handed in by the member, not by a moderator
              await Contribution.update({ id: contribution.id }, { moderatorId: null })
            })

            afterEach(async () => {
              await Contribution.delete({ id: contribution.id })
            })

            it('tells the member by mail', async () => {
              expect((await changesMemo()).errors).toBeUndefined()
              expect(sendContributionChangedByModeratorEmail).toHaveBeenCalledWith(
                expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                  contributionMemo: 'Vom Mitglied eingereicht',
                  contributionMemoUpdated: 'Von der Moderation geaendert',
                }),
              )
            })

            it('saves the change without a mail where the account of the member is deleted', async () => {
              await User.update({ id: bibi.id }, { deletedAt: new Date() })
              try {
                expect((await changesMemo()).errors).toBeUndefined()
              } finally {
                await User.update({ id: bibi.id }, { deletedAt: null })
              }
              await expect(
                Contribution.findOneByOrFail({ id: contribution.id }),
              ).resolves.toMatchObject({ memo: 'Von der Moderation geaendert', userId: bibi.id })
              expect(sendContributionChangedByModeratorEmail).not.toHaveBeenCalled()
            })
          })
        })

        describe('adminDeleteContribution', () => {
          describe('creation id does not exist', () => {
            it('throws an error', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({
                  mutation: adminDeleteContribution,
                  variables: {
                    id: -1,
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [new GraphQLError('Contribution not found')],
                }),
              )
            })

            it('logs the error "Contribution not found"', () => {
              expect(logger.error).toHaveBeenCalledWith('Contribution not found', -1)
            })
          })

          describe('admin deletes own user contribution', () => {
            let ownContribution: any
            beforeAll(async () => {
              await query({
                query: login,
                variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
              })
              ownContribution = await mutate({
                mutation: createContribution,
                variables: {
                  amount: '100',
                  memo: 'Test env contribution',
                  contributionDate: contributionDateFormatter(new Date()),
                },
              })
            })

            it('throws an error', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({
                  mutation: adminDeleteContribution,
                  variables: {
                    id: ownContribution.data.createContribution.id,
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [new GraphQLError('Own contribution can not be deleted as admin')],
                }),
              )
            })
          })

          describe('account of the member is deleted', () => {
            it('throws an error and leaves the contribution as it is', async () => {
              const contribution = await filedCreation({
                email: 'bibi@bloxberg.de',
                amount: 10,
                memo: 'Von einem geloeschten Mitglied',
                contributionDate: contributionDateFormatter(new Date()),
              })
              await User.update({ id: bibi.id }, { deletedAt: new Date() })
              try {
                await expect(
                  mutate({
                    mutation: adminDeleteContribution,
                    variables: { id: contribution.id },
                  }),
                ).resolves.toMatchObject({
                  errors: [new GraphQLError('User of contribution not found')],
                })
                await expect(
                  Contribution.findOneByOrFail({ id: contribution.id }),
                ).resolves.toMatchObject({
                  contributionStatus: contribution.contributionStatus,
                  deletedBy: null,
                })
              } finally {
                await User.update({ id: bibi.id }, { deletedAt: null })
                await Contribution.delete({ id: contribution.id })
              }
            })
          })

          describe('creation id does exist', () => {
            it('returns true', async () => {
              await expect(
                mutate({
                  mutation: adminDeleteContribution,
                  variables: {
                    id: creation?.id,
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  data: { adminDeleteContribution: true },
                }),
              )
            })

            it('stores the ADMIN_CONTRIBUTION_DELETE event in the database', async () => {
              await expect(DbEvent.find()).resolves.toContainEqual(
                expect.objectContaining({
                  type: EventType.ADMIN_CONTRIBUTION_DELETE,
                  affectedUserId: creation?.userId,
                  actingUserId: admin.id,
                  involvedContributionId: creation?.id,
                  amount: GradidoUnit.fromNumber(200),
                }),
              )
            })

            it('calls sendContributionDeletedEmail', () => {
              expect(sendContributionDeletedEmail).toHaveBeenCalledWith({
                firstName: 'Peter',
                lastName: 'Lustig',
                email: 'peter@lustig.de',
                language: 'de',
                senderAlias: admin.alias,
                contributionMemo: 'Das war leider zu Viel!',
                contributionFrontendLink: `${CONFIG.COMMUNITY_URL}/contributions/own-contributions/1#contributionListItem-${creation?.id}`,
              })
            })
          })

          describe('creation already confirmed', () => {
            it('throws an error', async () => {
              await userFactory(testEnv, bobBaumeister)
              await query({
                query: login,
                variables: { email: 'bob@baumeister.de', password: 'Aa12345_' },
              })
              const {
                data: { createContribution: confirmedContribution },
              } = await mutate({
                mutation: createContribution,
                variables: {
                  amount: '100',
                  memo: 'Confirmed Contribution',
                  contributionDate: contributionDateFormatter(new Date()),
                },
              })
              await query({
                query: login,
                variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
              })
              await mutate({
                mutation: confirmContribution,
                variables: {
                  id: confirmedContribution.id ? confirmedContribution.id : -1,
                },
              })
              await expect(
                mutate({
                  mutation: adminDeleteContribution,
                  variables: {
                    id: confirmedContribution.id ? confirmedContribution.id : -1,
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [new GraphQLError('A confirmed contribution can not be deleted')],
                }),
              )
              await DbTransaction.createQueryBuilder().delete().execute()
            })
          })
        })

        describe('confirmContribution', () => {
          describe('creation does not exits', () => {
            it('throws an error', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({
                  mutation: confirmContribution,
                  variables: {
                    id: -1,
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [new GraphQLError('Contribution not found')],
                }),
              )
            })

            it('logs the error "Contribution not found"', () => {
              expect(logger.error).toHaveBeenCalledWith('Contribution not found', -1)
            })
          })

          describe('confirm own creation', () => {
            beforeAll(async () => {
              const now = new Date()
              creation = await filedCreation({
                email: 'peter@lustig.de',
                amount: 400,
                memo: 'Herzlich Willkommen bei Gradido!',
                contributionDate: contributionDateFormatter(
                  new Date(now.getFullYear(), now.getMonth() - 1, 1),
                ),
              })
            })

            it('thows an error', async () => {
              jest.clearAllMocks()
              await expect(
                mutate({
                  mutation: confirmContribution,
                  variables: {
                    id: creation ? creation.id : -1,
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  errors: [new GraphQLError('Moderator can not confirm own contribution')],
                }),
              )
            })

            it('logs the error "Moderator can not confirm own contribution"', () => {
              expect(logger.error).toHaveBeenCalledWith(
                'Moderator can not confirm own contribution',
              )
            })
          })

          describe('confirm creation for other user', () => {
            beforeAll(async () => {
              const now = new Date()
              creation = await filedCreation({
                email: 'bibi@bloxberg.de',
                amount: 450,
                memo: 'Herzlich Willkommen bei Gradido liebe Bibi!',
                contributionDate: contributionDateFormatter(
                  new Date(now.getFullYear(), now.getMonth() - 2, 1),
                ),
              })
              await query({
                query: login,
                variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
              })
            })

            it('returns true', async () => {
              await expect(
                mutate({
                  mutation: confirmContribution,
                  variables: {
                    id: creation ? creation.id : -1,
                  },
                }),
              ).resolves.toEqual(
                expect.objectContaining({
                  data: { confirmContribution: true },
                }),
              )
            })

            it('stores the ADMIN_CONTRIBUTION_CONFIRM event in the database', async () => {
              await expect(DbEvent.find()).resolves.toContainEqual(
                expect.objectContaining({
                  type: EventType.ADMIN_CONTRIBUTION_CONFIRM,
                }),
              )
            })

            it('creates a transaction', async () => {
              const transaction = await DbTransaction.find()
              expect(transaction[0].amount.toString()).toBe('450')
              expect(transaction[0].memo).toBe('Herzlich Willkommen bei Gradido liebe Bibi!')
              expect(transaction[0].linkedTransactionId).toEqual(null)
              expect(transaction[0].transactionLinkId).toEqual(null)
              expect(transaction[0].previous).toEqual(null)
              expect(transaction[0].linkedUserId).toEqual(admin.id)
              expect(transaction[0].typeId).toEqual(1)
            })

            it('calls sendContributionConfirmedEmail', () => {
              expect(sendContributionConfirmedEmail).toHaveBeenCalledWith({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                email: 'bibi@bloxberg.de',
                language: 'de',
                senderAlias: admin.alias,
                contributionMemo: 'Herzlich Willkommen bei Gradido liebe Bibi!',
                contributionAmount: GradidoUnit.fromNumber(450),
                contributionFrontendLink: `${CONFIG.COMMUNITY_URL}/contributions/own-contributions/1#contributionListItem-${creation?.id}`,
              })
            })

            describe('confirm same contribution again', () => {
              it('throws an error', async () => {
                jest.clearAllMocks()
                await expect(
                  mutate({
                    mutation: confirmContribution,
                    variables: {
                      id: creation ? creation.id : -1,
                    },
                  }),
                ).resolves.toEqual(
                  expect.objectContaining({
                    errors: [new GraphQLError('Contribution already confirmed')],
                  }),
                )
              })
            })

            it('logs the error "Contribution already confirmed"', () => {
              expect(logger.error).toHaveBeenCalledWith(
                'Contribution already confirmed',
                expect.any(Number),
              )
            })
          })

          describe('confirm two creations one after the other quickly', () => {
            let c1: { id: number } | null
            let c2: { id: number } | null

            beforeAll(async () => {
              const now = new Date()
              c1 = await creationFactory({
                email: 'bibi@bloxberg.de',
                amount: 50,
                memo: 'Herzlich Willkommen bei Gradido liebe Bibi!',
                contributionDate: contributionDateFormatter(
                  new Date(now.getFullYear(), now.getMonth() - 2, 1),
                ),
              })
              c2 = await creationFactory({
                email: 'bibi@bloxberg.de',
                amount: 50,
                memo: 'Herzlich Willkommen bei Gradido liebe Bibi!',
                contributionDate: contributionDateFormatter(
                  new Date(now.getFullYear(), now.getMonth() - 2, 1),
                ),
              })
              await query({
                query: login,
                variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
              })
            })

            it('throws no error for the second confirmation', async () => {
              const r1 = mutate({
                mutation: confirmContribution,
                variables: {
                  id: c1 ? c1.id : -1,
                },
              })
              const r2 = mutate({
                mutation: confirmContribution,
                variables: {
                  id: c2 ? c2.id : -1,
                },
              })
              await expect(r1).resolves.toEqual(
                expect.objectContaining({
                  data: { confirmContribution: true },
                }),
              )
              await expect(r2).resolves.toEqual(
                expect.objectContaining({
                  data: { confirmContribution: true },
                }),
              )
            })
          })
        })
      })
    })
  })

  describe('adminListContributions', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        await expect(
          query({
            query: adminListContributions,
          }),
        ).resolves.toEqual(
          expect.objectContaining({
            errors: [new GraphQLError('401 Unauthorized')],
          }),
        )
      })
    })

    describe('authenticated as user', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      it('returns an error', async () => {
        await expect(
          query({
            query: adminListContributions,
          }),
        ).resolves.toEqual(
          expect.objectContaining({
            errors: [new GraphQLError('401 Unauthorized')],
          }),
        )
      })
    })

    describe('authenticated as admin', () => {
      beforeAll(async () => {
        await mutate({
          mutation: login,
          variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
        })
        await mutate({
          mutation: createContribution,
          variables: {
            amount: '100',
            memo: '#firefighters',
            contributionDate: new Date().toString(),
          },
        })
      })

      afterAll(() => {
        resetToken()
      })

      it('throw error for invalid ContributionStatus in statusFilter array', async () => {
        const { errors: errorObjects } = await query({
          query: adminListContributions,
          variables: {
            filter: {
              statusFilter: ['INVALID_STATUS'],
            },
          },
        })
        expect(errorObjects).toMatchObject([
          {
            message:
              'Variable "$filter" got invalid value "INVALID_STATUS" at "filter.statusFilter[0]"; Value "INVALID_STATUS" does not exist in "ContributionStatus" enum.',
            extensions: {
              code: 'BAD_USER_INPUT',
            },
          },
        ])
      })

      // The pin behind the member's name under a contribution reads a yes or no off the
      // member of the row. The member travels as the wallet's `User` type here, built from
      // the row this list joined: the switch and the place the answer is made of have to come
      // along with that join, and the guard on the field has to let the moderation through.
      // The place itself stays with the member, asked for in the same question.
      describe('the member of a row, on the map', () => {
        const BIBIS_PLACE = { longitude: 9.573224, latitude: 49.679437 }
        const originalGms = CONFIG.GMS_ACTIVE
        const originalMatching = CONFIG.MATCHING_ACTIVE

        beforeAll(async () => {
          // Bibi allows being found and has a place pinned; nobody else in this file does.
          await User.update(
            { id: bibi.id },
            { gmsAllowed: true, location: Location2Point(BIBIS_PLACE) },
          )
          const stored = await User.findOneOrFail({ where: { id: bibi.id } })
          expect(stored.gmsAllowed).toBe(true)
          expect(stored.location).toEqual(Location2Point(BIBIS_PLACE))
          CONFIG.GMS_ACTIVE = true
          CONFIG.MATCHING_ACTIVE = true
        })

        afterAll(async () => {
          CONFIG.GMS_ACTIVE = originalGms
          CONFIG.MATCHING_ACTIVE = originalMatching
          await User.update({ id: bibi.id }, { gmsAllowed: false })
        })

        it('tells the moderation who stands on the map, and keeps the place from it', async () => {
          const res: any = await query({
            query: adminListContributionsMemberOnMap,
            variables: { paginated: { pageSize: 20 } },
          })
          expect(res.errors).toBeUndefined()
          const members = res.data.adminListContributions.contributionList.map(
            (row: { user: unknown }) => row.user,
          )
          const ofBibi = members.filter(
            (member: { gradidoID: string }) => member.gradidoID === bibi.gradidoID.toString(),
          )
          const ofOthers = members.filter(
            (member: { gradidoID: string }) => member.gradidoID !== bibi.gradidoID.toString(),
          )
          // Rows of both kinds, or one of the two expectations below says nothing.
          expect(ofBibi.length).toBeGreaterThan(0)
          expect(ofOthers.length).toBeGreaterThan(0)
          for (const member of ofBibi) {
            expect(member).toEqual({
              gradidoID: bibi.gradidoID,
              findableOnMap: true,
              userLocation: null,
            })
          }
          for (const member of ofOthers) {
            expect(member).toEqual(
              expect.objectContaining({ findableOnMap: false, userLocation: null }),
            )
          }
        })
      })

      it('returns 18 creations in total', async () => {
        const {
          data: { adminListContributions: contributionListObject },
        } = await query({
          query: adminListContributions,
          variables: { paginated: { pageSize: 20 } },
        })

        expect(contributionListObject.contributionList).toHaveLength(18)
        // ⛔ What a face needs, on the path the moderation interface really uses: the member
        // named by the whole pair, and the date of the picture they show. `null` for the date
        // because nobody in the seeds has a picture -- what is measured is that the field is
        // filled in at all here, and that the pair travels with it.
        const withMember = contributionListObject.contributionList.find(
          (contribution: { user: unknown }) => contribution.user,
        )
        expect(withMember.user).toMatchObject({
          gradidoID: expect.any(String),
          avatarUpdatedAt: null,
        })
        expect(contributionListObject).toMatchObject({
          contributionCount: 18,
          contributionList: expect.arrayContaining([
            expect.objectContaining({
              amount: '100',
              id: expect.any(Number),
              memo: '#firefighters',
              messagesCount: 0,
              contributionStatus: 'PENDING',
              user: expect.objectContaining({
                firstName: 'Peter',
                lastName: 'Lustig',
                emailContact: expect.objectContaining({
                  email: 'peter@lustig.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '50',
              id: expect.any(Number),
              memo: 'Herzlich Willkommen bei Gradido liebe Bibi!',
              messagesCount: 0,
              contributionStatus: 'CONFIRMED',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '50',
              id: expect.any(Number),
              memo: 'Herzlich Willkommen bei Gradido liebe Bibi!',
              messagesCount: 0,
              contributionStatus: 'CONFIRMED',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '450',
              id: expect.any(Number),
              memo: 'Herzlich Willkommen bei Gradido liebe Bibi!',
              messagesCount: 0,
              contributionStatus: 'CONFIRMED',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '400',
              id: expect.any(Number),
              memo: 'Herzlich Willkommen bei Gradido!',
              messagesCount: 0,
              contributionStatus: 'PENDING',
              user: expect.objectContaining({
                firstName: 'Peter',
                lastName: 'Lustig',
                emailContact: expect.objectContaining({
                  email: 'peter@lustig.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '100',
              id: expect.any(Number),
              memo: 'Confirmed Contribution',
              messagesCount: 0,
              contributionStatus: 'CONFIRMED',
              user: expect.objectContaining({
                firstName: 'Bob',
                lastName: 'der Baumeister',
                emailContact: expect.objectContaining({
                  email: 'bob@baumeister.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '100',
              id: expect.any(Number),
              memo: 'Test env contribution',
              messagesCount: 0,
              contributionStatus: 'PENDING',
              user: expect.objectContaining({
                firstName: 'Peter',
                lastName: 'Lustig',
                emailContact: expect.objectContaining({
                  email: 'peter@lustig.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '200',
              id: expect.any(Number),
              memo: 'Aktives Grundeinkommen',
              messagesCount: 0,
              contributionStatus: 'PENDING',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '200',
              id: expect.any(Number),
              memo: 'Das war leider zu Viel!',
              messagesCount: 1,
              contributionStatus: 'DELETED',
              user: expect.objectContaining({
                firstName: 'Peter',
                lastName: 'Lustig',
                emailContact: expect.objectContaining({
                  email: 'peter@lustig.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '166',
              id: expect.any(Number),
              memo: 'Whatever contribution',
              messagesCount: 0,
              contributionStatus: 'DENIED',
              user: expect.objectContaining({
                firstName: 'Räuber',
                lastName: 'Hotzenplotz',
                emailContact: expect.objectContaining({
                  email: 'raeuber@hotzenplotz.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '166',
              id: expect.any(Number),
              memo: 'Whatever contribution',
              messagesCount: 0,
              contributionStatus: 'DELETED',
              user: expect.objectContaining({
                firstName: 'Räuber',
                lastName: 'Hotzenplotz',
                emailContact: expect.objectContaining({
                  email: 'raeuber@hotzenplotz.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '166',
              id: expect.any(Number),
              memo: 'Whatever contribution',
              messagesCount: 0,
              contributionStatus: 'CONFIRMED',
              user: expect.objectContaining({
                firstName: 'Räuber',
                lastName: 'Hotzenplotz',
                emailContact: expect.objectContaining({
                  email: 'raeuber@hotzenplotz.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '100',
              id: expect.any(Number),
              memo: 'Test contribution to delete',
              messagesCount: 0,
              contributionStatus: 'DELETED',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '100',
              id: expect.any(Number),
              memo: 'Test contribution to deny',
              messagesCount: 0,
              contributionStatus: 'DENIED',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '100',
              id: expect.any(Number),
              memo: 'Test contribution to confirm',
              messagesCount: 0,
              contributionStatus: 'CONFIRMED',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '100',
              id: expect.any(Number),
              memo: 'Test IN_PROGRESS contribution',
              messagesCount: 1,
              contributionStatus: 'IN_PROGRESS',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '10',
              id: expect.any(Number),
              memo: 'Test PENDING contribution update',
              messagesCount: 2,
              contributionStatus: 'PENDING',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '1000',
              id: expect.any(Number),
              memo: 'Herzlich Willkommen bei Gradido!',
              messagesCount: 0,
              contributionStatus: 'CONFIRMED',
              user: expect.objectContaining({
                firstName: 'Bibi',
                lastName: 'Bloxberg',
                emailContact: expect.objectContaining({
                  email: 'bibi@bloxberg.de',
                }),
              }),
            }),
          ]),
        })
      })

      it('returns two pending creations with page size set to 2', async () => {
        const {
          data: { adminListContributions: contributionListObject },
        } = await query({
          query: adminListContributions,
          variables: {
            paginated: {
              currentPage: 1,
              pageSize: 2,
              order: Order.DESC,
            },
            filter: {
              statusFilter: ['PENDING'],
            },
          },
        })
        expect(contributionListObject.contributionList).toHaveLength(2)
        expect(contributionListObject).toMatchObject({
          contributionCount: 5,
          contributionList: expect.arrayContaining([
            expect.objectContaining({
              amount: '100',
              id: expect.any(Number),
              memo: '#firefighters',
              messagesCount: 0,
              contributionStatus: 'PENDING',
              user: expect.objectContaining({
                firstName: 'Peter',
                lastName: 'Lustig',
                emailContact: expect.objectContaining({
                  email: 'peter@lustig.de',
                }),
              }),
            }),
            expect.objectContaining({
              amount: '400',
              id: expect.any(Number),
              memo: 'Herzlich Willkommen bei Gradido!',
              messagesCount: 0,
              contributionStatus: 'PENDING',
              user: expect.objectContaining({
                firstName: 'Peter',
                lastName: 'Lustig',
                emailContact: expect.objectContaining({
                  email: 'peter@lustig.de',
                }),
              }),
            }),
            expect.not.objectContaining({
              contributionStatus: 'DENIED',
            }),
            expect.not.objectContaining({
              contributionStatus: 'DELETED',
            }),
            expect.not.objectContaining({
              contributionStatus: 'CONFIRMED',
            }),
            expect.not.objectContaining({
              contributionStatus: 'IN_PROGRESS',
            }),
          ]),
        })
      })

      // A member keeps a row for every address they ever held. Without a search text the
      // list used to leave the address to the field resolver, which asked by `user_id`: after
      // a change MySQL picked one - in practice the oldest, the address the member had left.
      it('shows the address in force for a member who changed it', async () => {
        const peter = await User.findOneOrFail({
          where: { emailContact: { email: 'peter@lustig.de' } },
        })
        const newer = await UserContact.save(
          UserContact.create({
            userId: peter.id,
            email: 'peter-neu@lustig.de',
            type: UserContactType.USER_CONTACT_EMAIL,
            emailChecked: true,
            emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
            emailVerificationCode: '4711471147114711',
          }),
        )
        await User.update({ id: peter.id }, { emailId: newer.id })
        try {
          const {
            data: { adminListContributions: contributionListObject },
          } = await query({
            query: adminListContributions,
            variables: { paginated: { pageSize: 20 } },
          })
          const petersEmails = contributionListObject.contributionList
            .filter((contribution: { user: { firstName: string } }) => {
              return contribution.user.firstName === 'Peter'
            })
            .map(
              (contribution: { user: { emailContact: { email: string } } }) =>
                contribution.user.emailContact.email,
            )
          expect(petersEmails.length).toBeGreaterThan(0)
          expect(new Set(petersEmails)).toEqual(new Set(['peter-neu@lustig.de']))
        } finally {
          await User.update({ id: peter.id }, { emailId: peter.emailId })
          await UserContact.delete({ id: newer.id })
        }
      })

      // The address comes with the list's own query, not one lookup per row. The page asks for
      // the relations one level down, inside contributionList - that level used to go unread,
      // so they were never requested by name, and the field resolver looked the address up
      // once for every row. And a relation that was not requested used to be joined anyway.
      it('asks its query for exactly the relations the page asks for', async () => {
        const spy = findContributions as jest.MockedFunction<typeof findContributions>
        const lastRelations = () => spy.mock.calls[spy.mock.calls.length - 1][3]
        await query({ query: adminListContributions, variables: { paginated: { pageSize: 20 } } })
        expect(lastRelations()).toEqual({ user: { emailContact: true }, messages: true })

        await query({ query: adminListContributionIds })
        expect(lastRelations()).toEqual({ user: false, messages: false })
        const [rows] = await spy.mock.results[spy.mock.results.length - 1].value
        expect(rows.length).toBeGreaterThan(0)
        for (const row of rows) {
          expect(row.user).toBeUndefined()
          expect(row.messages).toBeUndefined()
        }
      })

      // One row of the list, reloaded after the moderator acted on it: the admin replaces the
      // row with this answer, so it has to carry the member too. It came back with `user: null`.
      describe('contribution by id', () => {
        it('returns the member with the address in force', async () => {
          const bibi = await User.findOneOrFail({
            where: { emailContact: { email: 'bibi@bloxberg.de' } },
          })
          const bibisContribution = await Contribution.findOneOrFail({ where: { userId: bibi.id } })
          const res = await query({
            query: contributionById,
            variables: { id: bibisContribution.id },
          })
          expect(res.errors).toBeUndefined()
          expect(res.data.contribution).toMatchObject({
            id: bibisContribution.id,
            user: { gradidoID: bibi.gradidoID, emailContact: { email: 'bibi@bloxberg.de' } },
          })
        })

        it('still refuses a deleted contribution', async () => {
          const deleted = await Contribution.findOneOrFail({
            where: { deletedAt: Not(IsNull()) },
            withDeleted: true,
          })
          const res = await query({ query: contributionById, variables: { id: deleted.id } })
          expect(res.errors).toEqual([new GraphQLError('Contribution not found')])
        })
      })

      describe('with user query', () => {
        it('returns only contributions of the queried user', async () => {
          const {
            data: { adminListContributions: contributionListObject },
          } = await query({
            query: adminListContributions,
            variables: {
              filter: {
                query: 'Peter',
              },
              paginated: { pageSize: 20 },
            },
          })
          expect(contributionListObject.contributionList).toHaveLength(4)
          expect(contributionListObject).toMatchObject({
            contributionCount: 4,
            contributionList: expect.arrayContaining([
              expect.objectContaining({
                amount: '100',
                id: expect.any(Number),
                memo: '#firefighters',
                messagesCount: 0,
                contributionStatus: 'PENDING',
                user: expect.objectContaining({
                  firstName: 'Peter',
                  lastName: 'Lustig',
                  emailContact: expect.objectContaining({
                    email: 'peter@lustig.de',
                  }),
                }),
              }),
              expect.objectContaining({
                amount: '400',
                id: expect.any(Number),
                memo: 'Herzlich Willkommen bei Gradido!',
                messagesCount: 0,
                contributionStatus: 'PENDING',
                user: expect.objectContaining({
                  firstName: 'Peter',
                  lastName: 'Lustig',
                  emailContact: expect.objectContaining({
                    email: 'peter@lustig.de',
                  }),
                }),
              }),
              expect.objectContaining({
                amount: '100',
                id: expect.any(Number),
                memo: 'Test env contribution',
                messagesCount: 0,
                contributionStatus: 'PENDING',
                user: expect.objectContaining({
                  firstName: 'Peter',
                  lastName: 'Lustig',
                  emailContact: expect.objectContaining({
                    email: 'peter@lustig.de',
                  }),
                }),
              }),
              expect.objectContaining({
                amount: '200',
                id: expect.any(Number),
                memo: 'Das war leider zu Viel!',
                messagesCount: 1,
                contributionStatus: 'DELETED',
                user: expect.objectContaining({
                  firstName: 'Peter',
                  lastName: 'Lustig',
                  emailContact: expect.objectContaining({
                    email: 'peter@lustig.de',
                  }),
                }),
              }),
            ]),
          })
        })

        // Successor of the removed "hide #hashtags" switch, and deliberately not the same
        // set: the filter asks which group a contribution belongs to, not whether its text
        // happens to contain a '#'. "#firefighters" is submitted without a group, so it is
        // one of the contributions no group moderator looks after -- the old switch hid it
        // for the wrong reason, and it is counted here.
        it('returns only contributions of the queried user that belong to no group', async () => {
          const {
            data: { adminListContributions: contributionListObject },
          } = await query({
            query: adminListContributions,
            variables: {
              filter: {
                query: 'Peter',
                creationGroup: '*untagged',
              },
              paginated: { pageSize: 20 },
            },
          })
          expect(contributionListObject.contributionList).toHaveLength(4)
          expect(contributionListObject).toMatchObject({
            contributionCount: 4,
            contributionList: expect.arrayContaining([
              expect.objectContaining({
                amount: '400',
                id: expect.any(Number),
                memo: 'Herzlich Willkommen bei Gradido!',
                messagesCount: 0,
                contributionStatus: 'PENDING',
                user: expect.objectContaining({
                  firstName: 'Peter',
                  lastName: 'Lustig',
                  emailContact: expect.objectContaining({
                    email: 'peter@lustig.de',
                  }),
                }),
              }),
              expect.objectContaining({
                amount: '100',
                id: expect.any(Number),
                memo: 'Test env contribution',
                messagesCount: 0,
                contributionStatus: 'PENDING',
                user: expect.objectContaining({
                  firstName: 'Peter',
                  lastName: 'Lustig',
                  emailContact: expect.objectContaining({
                    email: 'peter@lustig.de',
                  }),
                }),
              }),
              expect.objectContaining({
                amount: '200',
                id: expect.any(Number),
                memo: 'Das war leider zu Viel!',
                messagesCount: 1,
                contributionStatus: 'DELETED',
                user: expect.objectContaining({
                  firstName: 'Peter',
                  lastName: 'Lustig',
                  emailContact: expect.objectContaining({
                    email: 'peter@lustig.de',
                  }),
                }),
              }),
            ]),
          })
        })

        it('returns only contributions with #firefighter', async () => {
          const {
            data: { adminListContributions: contributionListObject },
          } = await query({
            query: adminListContributions,
            variables: {
              filter: {
                query: '#firefighter',
              },
            },
          })
          expect(contributionListObject.contributionList).toHaveLength(1)
          expect(contributionListObject).toMatchObject({
            contributionCount: 1,
            contributionList: expect.arrayContaining([
              expect.objectContaining({
                amount: '100',
                id: expect.any(Number),
                memo: '#firefighters',
                messagesCount: 0,
                contributionStatus: 'PENDING',
                user: expect.objectContaining({
                  firstName: 'Peter',
                  lastName: 'Lustig',
                  emailContact: expect.objectContaining({
                    email: 'peter@lustig.de',
                  }),
                }),
              }),
            ]),
          })
        })

        // Same point from the other side: the text search finds "#firefighters", and the
        // group filter keeps it because it belongs to no group.
        it('finds "#firefighters" when it belongs to no group', async () => {
          const {
            data: { adminListContributions: contributionListObject },
          } = await query({
            query: adminListContributions,
            variables: {
              filter: {
                query: '#firefighter',
                creationGroup: '*untagged',
              },
            },
          })
          expect(contributionListObject.contributionList).toHaveLength(1)
          expect(contributionListObject).toMatchObject({
            contributionCount: 1,
          })
        })

        // Every word of the text has to turn up somewhere in the row, in any order.
        describe('with several words', () => {
          const countFor = async (text: string): Promise<number> => {
            const res: any = await query({
              query: adminListContributions,
              variables: { filter: { query: text }, paginated: { pageSize: 20 } },
            })
            expect(res.errors).toBeUndefined()
            return res.data.adminListContributions.contributionCount
          }

          it.each([
            ['first and last name', 'Peter Lustig', 4],
            ['last and first name', 'Lustig Peter', 4],
            ['spaces around and between them', '  Peter   Lustig ', 4],
            ['a name and the memo', 'Peter firefighter', 1],
            ['a name and the address', 'Räuber raeuber@hotzenplotz.de', 3],
            ['a name and the username', 'Peter PeterL', 4],
            ['a word in somebody else only', 'Peter Hotzenplotz', 0],
            ['a word in nobody', 'Peter nobody-here', 0],
          ])('%s', async (_name, text, expected) => {
            expect(await countFor(text)).toBe(expected)
          })

          it('finds a member past what stands between first and last name', async () => {
            const raeuber = await User.findOneOrFail({ where: { firstName: 'Räuber' } })
            await User.update({ id: raeuber.id }, { firstName: 'Räuber E.' })
            try {
              expect(await countFor('Räuber Hotzenplotz')).toBe(3)
            } finally {
              await User.update({ id: raeuber.id }, { firstName: 'Räuber' })
            }
          })

          it('reads a text of nothing but spaces as no text', async () => {
            const everything = await countFor('')
            expect(everything).toBeGreaterThan(4)
            expect(await countFor('   ')).toBe(everything)
          })
        })

        // test for case sensitivity and email
        it('returns only contributions of the queried user email', async () => {
          const {
            data: { adminListContributions: contributionListObject },
          } = await query({
            query: adminListContributions,
            variables: {
              filter: {
                query: 'RAEUBER', // only found in lowercase in the email
              },
              paginated: { pageSize: 20 },
            },
          })
          expect(contributionListObject.contributionList).toHaveLength(3)
          expect(contributionListObject).toMatchObject({
            contributionCount: 3,
            contributionList: expect.arrayContaining([
              expect.objectContaining({
                amount: '166',
                id: expect.any(Number),
                memo: 'Whatever contribution',
                messagesCount: 0,
                contributionStatus: 'DENIED',
                user: expect.objectContaining({
                  firstName: 'Räuber',
                  lastName: 'Hotzenplotz',
                  emailContact: expect.objectContaining({
                    email: 'raeuber@hotzenplotz.de',
                  }),
                }),
              }),
              expect.objectContaining({
                amount: '166',
                id: expect.any(Number),
                memo: 'Whatever contribution',
                messagesCount: 0,
                contributionStatus: 'DELETED',
                user: expect.objectContaining({
                  firstName: 'Räuber',
                  lastName: 'Hotzenplotz',
                  emailContact: expect.objectContaining({
                    email: 'raeuber@hotzenplotz.de',
                  }),
                }),
              }),
              expect.objectContaining({
                amount: '166',
                id: expect.any(Number),
                memo: 'Whatever contribution',
                messagesCount: 0,
                contributionStatus: 'CONFIRMED',
                user: expect.objectContaining({
                  firstName: 'Räuber',
                  lastName: 'Hotzenplotz',
                  emailContact: expect.objectContaining({
                    email: 'raeuber@hotzenplotz.de',
                  }),
                }),
              }),
            ]),
          })
        })
      })
    })
  })
})
