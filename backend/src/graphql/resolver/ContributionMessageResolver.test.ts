import { ContributionStatus } from '@enum/ContributionStatus'
import { ApolloServerTestClient, cleanDB, resetToken, testEnvironment } from '@test/helpers'
import { getLogger } from 'config-schema/test/testSetup'
import { sendAddedContributionMessageEmail } from 'core'
import {
  AppDatabase,
  Contribution as DbContribution,
  ContributionMessage as DbContributionMessage,
  Event as DbEvent,
  EventType,
  User,
} from 'database'
import { GraphQLError } from 'graphql'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import {
  adminCreateContributionMessage,
  createContribution,
  createContributionMessage,
  login,
} from '@/seeds/graphql/mutations'
import { adminListContributionMessages, listContributionMessages } from '@/seeds/graphql/queries'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'
import { peterLustig } from '@/seeds/users/peter-lustig'

const logger = getLogger(
  `${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.ContributionMessageResolver`,
)
const logErrorLogger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.server.LogError`)
const interactionLogger = getLogger(
  `${LOG4JS_BASE_CATEGORY_NAME}.interactions.updateUnconfirmedContribution`,
)

jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendAddedContributionMessageEmail: jest.fn(),
  }
})

let mutate: ApolloServerTestClient['mutate']
let db: AppDatabase
let testEnv: {
  mutate: ApolloServerTestClient['mutate']
  query: ApolloServerTestClient['query']
  db: AppDatabase
}
let result: any

beforeAll(async () => {
  testEnv = await testEnvironment(logger)
  mutate = testEnv.mutate
  db = testEnv.db
  await cleanDB()
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

describe('ContributionMessageResolver', () => {
  describe('adminCreateContributionMessage', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        await expect(
          mutate({
            mutation: adminCreateContributionMessage,
            variables: { contributionId: 1, message: 'This is a test message' },
          }),
        ).resolves.toEqual(
          expect.objectContaining({
            errors: [new GraphQLError('401 Unauthorized')],
          }),
        )
      })
    })

    describe('authenticated', () => {
      beforeAll(async () => {
        await userFactoryDrizzle(bibiBloxberg) // seed alias 'BBB'
        // The message type answers with alias and colour digit instead of the real name
        // (NU-020/NU-017); this seed user has no alias of his own, so pin one here.
        await userFactoryDrizzle({ ...peterLustig, alias: 'peterl' })
        await userFactoryDrizzle(bobBaumeister)
        await mutate({
          mutation: login,
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
        result = await mutate({
          mutation: createContribution,
          variables: {
            amount: '100',
            memo: 'Test env contribution',
            contributionDate: new Date().toString(),
          },
        })
        await mutate({
          mutation: login,
          variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      describe('input not valid', () => {
        it('throws error when contribution does not exist', async () => {
          jest.clearAllMocks()
          await expect(
            mutate({
              mutation: adminCreateContributionMessage,
              variables: {
                contributionId: -1,
                message: 'Test',
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              errors: [
                new GraphQLError(
                  'ContributionMessage was not sent successfully: Error: Contribution not found',
                ),
              ],
            }),
          )
        })

        it('logs the error "ContributionMessage was not sent successfully: Error: Contribution not found"', () => {
          expect(logErrorLogger.error).toHaveBeenCalledWith(
            'ContributionMessage was not sent successfully: Error: Contribution not found',
            new Error('Contribution not found'),
          )
        })

        it('treat the logged-in user as a normal user, not as a moderator or admin if contribution.userId equals user.id', async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
          const result2 = await mutate({
            mutation: createContribution,
            variables: {
              amount: '100',
              memo: 'Test env contribution',
              contributionDate: new Date().toString(),
            },
          })
          const mutationResult = await mutate({
            mutation: adminCreateContributionMessage,
            variables: {
              contributionId: result2.data.createContribution.id,
              message: 'Test',
            },
          })
          expect(interactionLogger.debug).toHaveBeenCalledWith(
            'use UnconfirmedContributionUserAddMessageRole',
          )
          expect(mutationResult).toEqual(
            expect.objectContaining({
              data: {
                adminCreateContributionMessage: expect.objectContaining({
                  id: expect.any(Number),
                  message: 'Test',
                  type: 'DIALOG',
                  userAlias: 'peterl',
                  userAvatarColorIndex: 6,
                }),
              },
            }),
          )
        })
      })

      describe('contribution message type MODERATOR', () => {
        beforeAll(() => {
          jest.clearAllMocks()
        })

        it('creates ContributionMessage', async () => {
          await expect(
            mutate({
              mutation: adminCreateContributionMessage,
              variables: {
                contributionId: result.data.createContribution.id,
                message: 'Internal moderator communication',
                messageType: 'MODERATOR',
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              data: {
                adminCreateContributionMessage: expect.objectContaining({
                  id: expect.any(Number),
                  message: 'Internal moderator communication',
                  type: 'MODERATOR',
                  userAlias: 'peterl',
                  userAvatarColorIndex: 6,
                }),
              },
            }),
          )
        })

        it('does not call sendAddedContributionMessageEmail', () => {
          expect(sendAddedContributionMessageEmail).not.toHaveBeenCalled()
        })

        it('does not change contribution status', async () => {
          await expect(DbContribution.find()).resolves.toContainEqual(
            expect.objectContaining({
              id: result.data.createContribution.id,
              contributionStatus: ContributionStatus.PENDING,
            }),
          )
        })
      })

      describe('valid input', () => {
        it('creates ContributionMessage', async () => {
          await expect(
            mutate({
              mutation: adminCreateContributionMessage,
              variables: {
                contributionId: result.data.createContribution.id,
                message: 'Admin Test',
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              data: {
                adminCreateContributionMessage: expect.objectContaining({
                  id: expect.any(Number),
                  message: 'Admin Test',
                  type: 'DIALOG',
                  userAlias: 'peterl',
                  userAvatarColorIndex: 6,
                }),
              },
            }),
          )
        })

        it('calls sendAddedContributionMessageEmail', () => {
          expect(sendAddedContributionMessageEmail).toHaveBeenCalledWith({
            firstName: 'Bibi',
            lastName: 'Bloxberg',
            email: 'bibi@bloxberg.de',
            language: 'de',
            message: 'Admin Test',
            senderAlias: 'peterl',
            contributionMemo: 'Test env contribution',
            contributionFrontendLink: `${CONFIG.COMMUNITY_URL}/contributions/own-contributions/1#contributionListItem-${result.data.createContribution.id}`,
            // ⭐ And this is the point of the flag, asserted where it matters most: the
            // ORDINARY moderator message keeps its reply button. Only a caller that
            // confirms the contribution straight after commenting says false, and this is
            // not one — it asks a question and waits for the answer.
            //
            // ⚠️ An exact `toBeCalledWith`, so a new field in the call belongs here. That
            // is a feature: whoever adds one has to say what it means for this path.
            answerable: true,
            hasImage: false,
          })
        })

        it('changes contribution status', async () => {
          await expect(DbContribution.find()).resolves.toContainEqual(
            expect.objectContaining({
              id: result.data.createContribution.id,
              contributionStatus: ContributionStatus.IN_PROGRESS,
            }),
          )
        })

        it('stores the ADMIN_CONTRIBUTION_MESSAGE_CREATE event in the database', async () => {
          await expect(DbEvent.find()).resolves.toContainEqual(
            expect.objectContaining({
              type: EventType.ADMIN_CONTRIBUTION_MESSAGE_CREATE,
              affectedUserId: expect.any(Number),
              actingUserId: expect.any(Number),
              involvedContributionId: result.data.createContribution.id,
              involvedContributionMessageId: expect.any(Number),
            }),
          )
        })
      })

      describe('account of the member is deleted', () => {
        let contribution: DbContribution

        beforeEach(async () => {
          await mutate({
            mutation: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })
          const created = await mutate({
            mutation: createContribution,
            variables: {
              amount: '10',
              memo: 'Beitrag eines geloeschten Mitglieds',
              contributionDate: new Date().toString(),
            },
          })
          contribution = await DbContribution.findOneByOrFail({
            id: created.data.createContribution.id,
          })
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })
          await User.update({ id: contribution.userId }, { deletedAt: new Date() })
          jest.clearAllMocks()
        })

        afterEach(async () => {
          await User.update({ id: contribution.userId }, { deletedAt: null })
          await DbContributionMessage.delete({ contributionId: contribution.id })
          await DbContribution.delete({ id: contribution.id })
        })

        // The resubmission date makes the note change the contribution as well.
        it.each([
          ['DIALOG', ContributionStatus.IN_PROGRESS],
          ['MODERATOR', ContributionStatus.PENDING],
        ])(
          'saves a %s message without a mail, and the contribution keeps its member',
          async (messageType, contributionStatus) => {
            const answer = await mutate({
              mutation: adminCreateContributionMessage,
              variables: {
                contributionId: contribution.id,
                message: 'Nachricht der Moderation',
                messageType,
                resubmissionAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toString(),
              },
            })

            await expect(
              DbContribution.findOneByOrFail({ id: contribution.id }),
            ).resolves.toMatchObject({
              userId: contribution.userId,
              contributionStatus,
              resubmissionAt: expect.any(Date),
            })
            expect(answer.errors).toBeUndefined()
            await expect(
              DbContributionMessage.findBy({ contributionId: contribution.id }),
            ).resolves.toHaveLength(1)
            await expect(
              DbEvent.findOneByOrFail({
                type: EventType.ADMIN_CONTRIBUTION_MESSAGE_CREATE,
                involvedContributionId: contribution.id,
              }),
            ).resolves.toMatchObject({ affectedUserId: contribution.userId })
            expect(sendAddedContributionMessageEmail).not.toHaveBeenCalled()
          },
        )
      })
    })
  })

  describe('createContributionMessage', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        await expect(
          mutate({
            mutation: createContributionMessage,
            variables: { contributionId: 1, message: 'This is a test message' },
          }),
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
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      describe('input not valid', () => {
        it('throws error when contribution does not exist', async () => {
          jest.clearAllMocks()
          await expect(
            mutate({
              mutation: createContributionMessage,
              variables: {
                contributionId: -1,
                message: 'Test',
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              errors: [
                new GraphQLError(
                  'ContributionMessage was not sent successfully: Error: Contribution not found',
                ),
              ],
            }),
          )
        })

        it('logs the error "ContributionMessage was not sent successfully: Error: Contribution not found"', () => {
          expect(logErrorLogger.error).toHaveBeenCalledWith(
            'ContributionMessage was not sent successfully: Error: Contribution not found',
            new Error('Contribution not found'),
          )
        })

        it('other user tries to send createContributionMessage but is also moderator or admin so it is allowed', async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
          })

          const mutationResult = await mutate({
            mutation: createContributionMessage,
            variables: {
              contributionId: result.data.createContribution.id,
              message: 'Test',
            },
          })

          expect(interactionLogger.debug).toHaveBeenCalledWith(
            'use UnconfirmedContributionAdminAddMessageRole',
          )

          expect(mutationResult).toEqual(
            expect.objectContaining({
              data: {
                createContributionMessage: expect.objectContaining({
                  id: expect.any(Number),
                  message: 'Test',
                  type: 'DIALOG',
                  userAlias: 'peterl',
                  userAvatarColorIndex: 6,
                }),
              },
            }),
          )
        })

        it('throws error when other user tries to send createContributionMessage', async () => {
          jest.clearAllMocks()
          await mutate({
            mutation: login,
            variables: { email: 'bob@baumeister.de', password: 'Aa12345_' },
          })
          const mutationResult = await mutate({
            mutation: createContributionMessage,
            variables: {
              contributionId: result.data.createContribution.id,
              message: 'Test',
            },
          })
          expect(interactionLogger.debug).toHaveBeenCalledWith(
            'use UnconfirmedContributionAdminAddMessageRole',
          )

          expect(mutationResult).toEqual(
            expect.objectContaining({
              errors: [
                new GraphQLError(
                  'ContributionMessage was not sent successfully: Error: missing right ADMIN_CREATE_CONTRIBUTION_MESSAGE for user',
                ),
              ],
            }),
          )
        })

        it('logs the error "ContributionMessage was not sent successfully: Error: missing right ADMIN_CREATE_CONTRIBUTION_MESSAGE for user"', () => {
          expect(logErrorLogger.error).toHaveBeenNthCalledWith(
            1,
            'missing right ADMIN_CREATE_CONTRIBUTION_MESSAGE for user',
            expect.any(Number),
          )
          expect(logErrorLogger.error).toHaveBeenNthCalledWith(
            2,
            'ContributionMessage was not sent successfully: Error: missing right ADMIN_CREATE_CONTRIBUTION_MESSAGE for user',
            new Error('missing right ADMIN_CREATE_CONTRIBUTION_MESSAGE for user'),
          )
        })
      })

      describe('valid input', () => {
        beforeAll(async () => {
          await mutate({
            mutation: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })
        })

        it('creates ContributionMessage', async () => {
          await expect(
            mutate({
              mutation: createContributionMessage,
              variables: {
                contributionId: result.data.createContribution.id,
                message: 'User Test',
              },
            }),
          ).resolves.toEqual(
            expect.objectContaining({
              data: {
                createContributionMessage: expect.objectContaining({
                  id: expect.any(Number),
                  message: 'User Test',
                  type: 'DIALOG',
                  userAlias: 'BBB',
                  userAvatarColorIndex: 2,
                }),
              },
            }),
          )
        })

        it('stores the CONTRIBUTION_MESSAGE_CREATE event in the database', async () => {
          await expect(DbEvent.find()).resolves.toContainEqual(
            expect.objectContaining({
              type: EventType.CONTRIBUTION_MESSAGE_CREATE,
              affectedUserId: expect.any(Number),
              actingUserId: expect.any(Number),
              involvedContributionId: result.data.createContribution.id,
              involvedContributionMessageId: expect.any(Number),
            }),
          )
        })
      })
    })
  })

  describe('listContributionMessages', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        await expect(
          mutate({
            mutation: listContributionMessages,
            variables: { contributionId: 1 },
          }),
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
          variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
        })
      })

      afterAll(() => {
        resetToken()
      })

      /**
       * ⛔ The thread belongs to the member whose contribution it is. Before the guard this
       * query filtered by the contribution id alone, so counting ids up from one handed any
       * signed-in member somebody else's dialogue.
       *
       * ⚠️ Bob asks for BIBI's contribution -- the one created at the top of this file --
       * and that is the point: he is a perfectly ordinary member with the right this query
       * asks for.
       */
      it('refuses the thread of another member, in the same words as for an id that does not exist', async () => {
        // ⚠️ `finally`, because the client is shared: a failing assertion here would
        // otherwise leave the session on Bob, and the test after this one would fall over
        // the guard rather than over its own subject -- one fault, two symptoms, and the
        // second one at the wrong address (coderabbit, #3888).
        try {
          await mutate({
            mutation: login,
            variables: { email: 'bob@baumeister.de', password: 'Aa12345_' },
          })

          const foreign = await mutate({
            mutation: listContributionMessages,
            variables: { contributionId: result.data.createContribution.id },
          })
          const unknown = await mutate({
            mutation: listContributionMessages,
            variables: { contributionId: 424242 },
          })

          expect(foreign).toEqual(
            expect.objectContaining({
              errors: [new GraphQLError('Can not list the messages of another user')],
            }),
          )
          // The same answer, so the error cannot be read as "this id exists".
          expect(unknown).toEqual(foreign)
        } finally {
          await mutate({
            mutation: login,
            variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
          })
        }
      })

      it('returns a list of contributionmessages without type MODERATOR', async () => {
        await expect(
          mutate({
            mutation: listContributionMessages,
            variables: { contributionId: result.data.createContribution.id },
          }),
        ).resolves.toEqual(
          expect.objectContaining({
            data: {
              listContributionMessages: {
                count: 3,
                messages: expect.arrayContaining([
                  expect.objectContaining({
                    id: expect.any(Number),
                    message: 'Admin Test',
                    type: 'DIALOG',
                    userAlias: 'peterl',
                    userId: expect.any(Number),
                    userAvatarColorIndex: 6,
                  }),
                  expect.objectContaining({
                    id: expect.any(Number),
                    message: 'Test',
                    type: 'DIALOG',
                    userAlias: 'peterl',
                    userId: expect.any(Number),
                    userAvatarColorIndex: 6,
                  }),
                  expect.objectContaining({
                    id: expect.any(Number),
                    message: 'User Test',
                    type: 'DIALOG',
                    userAlias: 'BBB',
                    userId: expect.any(Number),
                    userAvatarColorIndex: 2,
                    // The author as the wallet names a member, plus the date of the picture
                    // they show -- `null` here because nobody in the seeds has one, which is
                    // exactly what a member without a picture hands a thread.
                    userGradidoID: expect.any(String),
                    userAvatarUpdatedAt: null,
                  }),
                ]),
              },
            },
          }),
        )
      })
    })
  })

  describe('adminListContributionMessages', () => {
    describe('unauthenticated', () => {
      it('returns an error', async () => {
        await expect(
          mutate({
            mutation: adminListContributionMessages,
            variables: { contributionId: 1 },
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

      it('returns an error', async () => {
        await expect(
          mutate({
            mutation: adminListContributionMessages,
            variables: { contributionId: 1 },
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
      })

      afterAll(() => {
        resetToken()
      })

      it('returns a list of contributionmessages with type MODERATOR', async () => {
        await expect(
          mutate({
            mutation: adminListContributionMessages,
            variables: { contributionId: result.data.createContribution.id },
          }),
        ).resolves.toEqual(
          expect.objectContaining({
            data: {
              adminListContributionMessages: {
                count: 4,
                messages: expect.arrayContaining([
                  expect.objectContaining({
                    id: expect.any(Number),
                    message: 'Admin Test',
                    type: 'DIALOG',
                    userAlias: 'peterl',
                    userId: expect.any(Number),
                    userAvatarColorIndex: 6,
                  }),
                  expect.objectContaining({
                    id: expect.any(Number),
                    message: 'Test',
                    type: 'DIALOG',
                    userAlias: 'peterl',
                    userId: expect.any(Number),
                    userAvatarColorIndex: 6,
                  }),
                  expect.objectContaining({
                    id: expect.any(Number),
                    message: 'User Test',
                    type: 'DIALOG',
                    userAlias: 'BBB',
                    userId: expect.any(Number),
                    userAvatarColorIndex: 2,
                  }),
                  expect.objectContaining({
                    id: expect.any(Number),
                    message: 'Internal moderator communication',
                    type: 'MODERATOR',
                    userAlias: 'peterl',
                    userId: expect.any(Number),
                    userAvatarColorIndex: 6,
                  }),
                ]),
              },
            },
          }),
        )
      })
    })
  })

  // Last on purpose: the messages written here would otherwise be counted by the lists
  // above.
  // Whose words a message carries: the admin names the model of the Crea draft it inserted,
  // and the row keeps the name. A member's own message is theirs, whatever the client sends.
  describe('the model named on a message', () => {
    const aiModelOf = async (id: number) =>
      (await DbContributionMessage.findOneOrFail({ where: { id } })).aiModel

    afterAll(() => {
      resetToken()
    })

    it('is recorded on a moderator message', async () => {
      await mutate({
        mutation: login,
        variables: { email: 'peter@lustig.de', password: 'Aa12345_' },
      })
      const { data, errors } = await mutate({
        mutation: adminCreateContributionMessage,
        variables: {
          contributionId: result.data.createContribution.id,
          message: 'Danke für deinen Beitrag!',
          aiModel: 'claude-test',
        },
      })
      expect(errors).toBeUndefined()
      expect(await aiModelOf(data.adminCreateContributionMessage.id)).toBe('claude-test')
    })

    it('stays empty on a moderator message that names none', async () => {
      const { data } = await mutate({
        mutation: adminCreateContributionMessage,
        variables: {
          contributionId: result.data.createContribution.id,
          message: 'Von Hand geschrieben',
          messageType: 'MODERATOR',
        },
      })
      expect(await aiModelOf(data.adminCreateContributionMessage.id)).toBeNull()
    })

    it("is ignored on a member's own message", async () => {
      await mutate({
        mutation: login,
        variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
      })
      const { data, errors } = await mutate({
        mutation: createContributionMessage,
        variables: {
          contributionId: result.data.createContribution.id,
          message: 'Gern geschehen',
          aiModel: 'claude-test',
        },
      })
      expect(errors).toBeUndefined()
      expect(await aiModelOf(data.createContributionMessage.id)).toBeNull()
    })
  })
})
