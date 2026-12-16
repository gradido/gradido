/* eslint-disable no-use-before-define */

import { GradidoUnit, Uuid } from 'shared'
import {
  BaseEntity,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm'
import { Contribution } from './Contribution'
import { DltTransaction } from './DltTransaction'
import { TransactionLink } from './TransactionLink'
import { GradidoUnitTransformer } from './transformer/GradidoUnitTransformer'
import { UuidTransformer } from './transformer/UuidTransformer'

@Entity('transactions')
export class Transaction extends BaseEntity {
  @PrimaryGeneratedColumn('increment', { unsigned: true })
  id: number

  @Column({ type: 'int', unsigned: true, unique: true, nullable: true, default: null })
  previous: number | null

  @Column({ name: 'type_id', type: 'int', unsigned: true, nullable: false })
  typeId: number

  @Column({
    name: 'transaction_link_id',
    type: 'int',
    unsigned: true,
    nullable: true,
    default: null,
  })
  transactionLinkId?: number | null

  /**
   * The thank you card this booking was made with, on both rows of it.
   *
   * ⚠️ The card, not its name: cards cannot be renamed, so a copy of the name could not
   * diverge today -- but pointing at the card cannot go stale even if that changes, and the
   * name is then looked up where it is shown rather than carried by every booking.
   */
  @Column({
    name: 'thank_you_card_id',
    type: 'int',
    unsigned: true,
    nullable: true,
    default: null,
  })
  thankYouCardId?: number | null

  /**
   * The picture a member sent with this transfer (`transaction_pictures`), on both rows of it.
   * Written by executeTransaction only, with the id the server gave the picture in the same
   * call; each of the two members gets the picture through their own row.
   */
  @Column({
    name: 'transaction_picture_id',
    type: 'int',
    unsigned: true,
    nullable: true,
    default: null,
  })
  transactionPictureId?: number | null

  /**
   * Whether the recipient saw the transfer (migration 0169), on a RECEIVE row only. Set when a
   * received transfer is booked; marked later through Drizzle (`dbMarkReceivedTransferSeen`).
   */
  @Column({ type: 'bool', default: false })
  seen?: boolean

  @Column({
    name: 'amount_gdd4',
    type: 'bigint',
    nullable: false,
    transformer: GradidoUnitTransformer,
  })
  amount: GradidoUnit

  @Column({
    name: 'balance_gdd4',
    type: 'bigint',
    nullable: false,
    transformer: GradidoUnitTransformer,
  })
  balance: GradidoUnit

  @Column({
    name: 'balance_date',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
    nullable: false,
  })
  balanceDate: Date

  @Column({
    name: 'decay_gdd4',
    type: 'bigint',
    nullable: false,
    transformer: GradidoUnitTransformer,
  })
  decay: GradidoUnit

  @Column({
    name: 'decay_start',
    type: 'datetime',
    precision: 3,
    nullable: true,
    default: null,
  })
  decayStart: Date | null

  @Column({
    name: 'decay_calculation_type',
    type: 'int',
    unsigned: true,
    nullable: false,
    default: 0,
  })
  decayCalculationType: number = 0

  @Column({ type: 'varchar', length: 512, nullable: false, collation: 'utf8mb4_unicode_ci' })
  memo: string

  @Column({ name: 'creation_date', type: 'datetime', precision: 3, nullable: true, default: null })
  creationDate: Date | null

  @Column({ name: 'user_id', type: 'int', unsigned: true, nullable: false })
  userId: number

  @Column({
    name: 'user_community_uuid',
    type: 'binary',
    length: 16,
    transformer: UuidTransformer,
    nullable: true,
  })
  userCommunityUuid: Uuid | null

  @Column({
    name: 'user_gradido_id',
    type: 'binary',
    length: 16,
    transformer: UuidTransformer,
    nullable: false,
  })
  userGradidoID: Uuid

  @Column({
    name: 'user_name',
    type: 'varchar',
    length: 512,
    nullable: true,
    collation: 'utf8mb4_unicode_ci',
  })
  userName: string | null

  @Column({
    name: 'linked_user_id',
    type: 'int',
    unsigned: true,
    nullable: true,
    default: null,
  })
  linkedUserId?: number | null

  @Column({
    name: 'linked_user_community_uuid',
    type: 'binary',
    length: 16,
    transformer: UuidTransformer,
    nullable: true,
  })
  linkedUserCommunityUuid: Uuid | null

  @Column({
    name: 'linked_user_gradido_id',
    type: 'binary',
    length: 16,
    transformer: UuidTransformer,
    nullable: true,
  })
  linkedUserGradidoID: Uuid | null

  @Column({
    name: 'linked_user_name',
    type: 'varchar',
    length: 512,
    nullable: true,
    collation: 'utf8mb4_unicode_ci',
  })
  linkedUserName: string | null

  @Column({
    name: 'linked_transaction_id',
    type: 'int',
    unsigned: true,
    nullable: true,
    default: null,
  })
  linkedTransactionId?: number | null

  @OneToOne(
    () => Contribution,
    (contribution) => contribution.transaction,
  )
  @JoinColumn({ name: 'id', referencedColumnName: 'transactionId' })
  contribution?: Contribution | null

  @OneToOne(
    () => DltTransaction,
    (dlt) => dlt.transactionId,
  )
  @JoinColumn({ name: 'id', referencedColumnName: 'transactionId' })
  dltTransaction?: DltTransaction | null

  @OneToOne(() => Transaction)
  @JoinColumn({ name: 'previous' })
  previousTransaction?: Transaction | null

  @ManyToOne(
    () => TransactionLink,
    (transactionLink) => transactionLink.transactions,
  )
  @JoinColumn({ name: 'transaction_link_id' })
  transactionLink?: TransactionLink | null
}
