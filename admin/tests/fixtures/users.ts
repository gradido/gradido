// AI-GENERATED — not an architecture reference
import { moderator } from './signIn'

const COMMUNITY = moderator.communityUuid

/** A member as searchUsers lists them; `id` makes the names, the rest is set by `more`. */
export const member = (id: number, more: Record<string, unknown> = {}) => ({
  userId: id,
  firstName: `First${id}`,
  lastName: `Last${id}`,
  alias: `member${id}`,
  email: `member${id}@example.org`,
  // GradidoUnit: the server sends amounts as strings
  creation: ['1000', '1000', '1000'],
  emailChecked: true,
  emailConfirmationSend: null,
  deletedAt: null,
  createdAt: '2026-01-15T10:00:00.000Z',
  role: null,
  // the tick of a moderator (K6), as an administrator reads it: no where there is no role row
  supportDuty: false,
  creationAllowed: true,
  gradidoID: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
  communityUuid: COMMUNITY,
  findableOnMap: false,
  ...more,
})

export const searchUsers = (
  userList: ReturnType<typeof member>[],
  userCount = userList.length,
) => ({
  userCount,
  userList,
})

/** A member of another community as searchForeignUsers lists them, stored without their name. */
export const foreignUser = (id: number, more: Record<string, unknown> = {}) => ({
  userId: id,
  gradidoID: `00000000-0000-4000-9000-${String(id).padStart(12, '0')}`,
  communityUuid: '7c0e5b62-3a55-4b0e-8b1c-5d8f1a2e4c33',
  communityName: 'Far Away',
  alias: `wanderer${id}`,
  firstName: null,
  lastName: null,
  createdAt: '2026-01-15T10:00:00.000Z',
  deletedAt: null,
  ...more,
})

/** How many members the text finds under each tab of the member search. */
export const tabCounts = { all: 6140, activated: 5312, unconfirmed: 698, deleted: 130, foreign: 33 }
