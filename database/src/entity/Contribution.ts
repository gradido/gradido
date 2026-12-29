import { GradidoUnit } from 'shared'
import {
  BaseEntity,
  Column,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm'
import { type ContributionMessage as ContributionMessageType } from './ContributionMessage'
import { type Transaction as TransactionType } from './Transaction'
import { GradidoUnitTransformer } from './transformer/GradidoUnitTransformer'
import { type User as UserType } from './User'

@Entity('contributions')
export class Contribution extends BaseEntity {
  @PrimaryGeneratedColumn('increment', { unsigned: true })
  id: number

  @Column({ type: 'int', unsigned: true, nullable: false, name: 'user_id' })
  userId: number

  @ManyToOne(
    () => require('./User').User,
    (user: UserType) => user.contributions,
  )
  @JoinColumn({ name: 'user_id' })
  user: UserType

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP', name: 'created_at' })
  createdAt: Date

  @Column({ type: 'datetime', name: 'resubmission_at', default: null, nullable: true })
  resubmissionAt: Date | null

  @Column({ type: 'datetime', nullable: false, name: 'contribution_date' })
  contributionDate: Date

  @Column({ type: 'varchar', length: 512, nullable: false, collation: 'utf8mb4_unicode_ci' })
  memo: string

  @Column({
    name: 'amount_gdd4',
    type: 'bigint',
    nullable: false,
    transformer: GradidoUnitTransformer,
  })
  amount: GradidoUnit

  @Column({ type: 'int', unsigned: true, nullable: true, name: 'moderator_id' })
  moderatorId: number | null

  @Column({ type: 'int', unsigned: true, nullable: true, name: 'contribution_link_id' })
  contributionLinkId: number | null

  @Column({ type: 'int', unsigned: true, nullable: true, name: 'confirmed_by' })
  confirmedBy: number | null

  @Column({ type: 'datetime', nullable: true, name: 'confirmed_at' })
  confirmedAt: Date | null

  @Column({ type: 'int', unsigned: true, nullable: true, name: 'denied_by' })
  deniedBy: number | null

  @Column({ type: 'datetime', nullable: true, name: 'denied_at' })
  deniedAt: Date | null

  @Column({
    name: 'contribution_type',
    type: 'varchar',
    length: 12,
    nullable: false,
    default: 'ADMIN',
    collation: 'utf8mb4_unicode_ci',
  })
  contributionType: string

  @Column({
    name: 'contribution_status',
    type: 'varchar',
    length: 12,
    nullable: false,
    default: 'PENDING',
    collation: 'utf8mb4_unicode_ci',
  })
  contributionStatus: string

  @Column({ type: 'int', unsigned: true, nullable: true, name: 'transaction_id' })
  transactionId: number | null

  @Column({ type: 'datetime', nullable: true, name: 'updated_at' })
  updatedAt: Date | null

  @Column({ type: 'int', nullable: true, unsigned: true, name: 'updated_by' })
  updatedBy: number | null

  // Group functions: when the group was set through the group field — on
  // submission and on every later change, including a change to "no group". NULL means it
  // was never set that way, which is the only case where a legacy inline "#tag" in the memo
  // still counts. Once this carries a timestamp, hashtags in the text are free text.
  @Column({ type: 'datetime', precision: 3, nullable: true, name: 'creation_groups_set_at' })
  creationGroupsSetAt: Date | null

  // Part of the member's first creation (ES-002, migration 0170): the bundle the window filed.
  @Column({ name: 'first_creation', type: 'bool', default: false })
  firstCreation: boolean

  // A link to files, for the member and the moderation: beside the memo, which the community's
  // list shows (migration 0191).
  @Column({ name: 'file_link', type: 'varchar', length: 512, nullable: true, default: null })
  fileLink: string | null

  @DeleteDateColumn({ type: 'datetime', name: 'deleted_at' })
  deletedAt: Date | null

  @DeleteDateColumn({ type: 'int', unsigned: true, nullable: true, name: 'deleted_by' })
  deletedBy: number | null

  @OneToMany(
    () => require('./ContributionMessage').ContributionMessage,
    (message: ContributionMessageType) => message.contribution,
  )
  @JoinColumn({ name: 'contribution_id' })
  messages?: ContributionMessageType[]

  @OneToOne(
    () => require('./Transaction').Transaction,
    (transaction: TransactionType) => transaction.contribution,
  )
  @JoinColumn({ name: 'transaction_id' })
  transaction?: TransactionType | null
}
