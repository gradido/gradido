// AI-GENERATED — not an architecture reference
import { dbInsertCreationGroups, dbInsertUserCreationGroups } from '../../queries/creationGroups'
import { UserCreationGroupInsert } from '../../schemas/drizzle.schema'
import { SEED_BATCH_SIZE } from '../factory/batchSize'
import { ScaledMember } from './members'
import {
  CREATION_GROUP_COUNT,
  CREATION_GROUPS_PER_CONTRIBUTION,
  CREATION_GROUPS_PER_MEMBER,
  GROUP_SIZE_SPREAD,
} from './profile'
import { SeedRandom } from './random'

/** Who is in which creation groups, and which of them a contribution goes to. */
export class CreationGroupChoice {
  private readonly groupIdsByMember = new Map<number, number[]>()

  constructor(
    private readonly random: SeedRandom,
    members: ScaledMember[],
  ) {
    const sizes = Array.from(
      { length: CREATION_GROUP_COUNT },
      (_, index) => [index + 1, random.heavyTail(GROUP_SIZE_SPREAD)] as const,
    )
    for (const member of members) {
      if (member.creationWeight === 0) {
        continue
      }
      const groupIds = new Set<number>()
      for (let n = random.weighted(CREATION_GROUPS_PER_MEMBER); n > 0; n--) {
        // the same group drawn twice counts once
        groupIds.add(random.weighted(sizes))
      }
      if (groupIds.size > 0) {
        this.groupIdsByMember.set(member.id, [...groupIds])
      }
    }
  }

  /** The members' personal lists, the main group first. */
  memberRows(): UserCreationGroupInsert[] {
    return [...this.groupIdsByMember].flatMap(([userId, groupIds]) =>
      groupIds.map((creationGroupId, sortOrder) => ({ userId, creationGroupId, sortOrder })),
    )
  }

  /** The groups of the member's next contribution, out of their own list. */
  forContribution(memberId: number): number[] {
    const groupIds = this.groupIdsByMember.get(memberId)
    return groupIds ? groupIds.slice(0, this.random.weighted(CREATION_GROUPS_PER_CONTRIBUTION)) : []
  }
}

/** Writes the groups, whose ids count from 1 as the database was emptied, and the members' lists. */
export async function seedCreationGroups(choice: CreationGroupChoice): Promise<number> {
  await dbInsertCreationGroups(
    Array.from({ length: CREATION_GROUP_COUNT }, (_, index) => ({
      id: index + 1,
      tag: `Seedgruppe${index + 1}`,
      name: `Seed-Gruppe ${index + 1}`,
    })),
  )
  const rows = choice.memberRows()
  for (let offset = 0; offset < rows.length; offset += SEED_BATCH_SIZE) {
    await dbInsertUserCreationGroups(rows.slice(offset, offset + SEED_BATCH_SIZE))
  }
  return rows.length
}
