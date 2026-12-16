/* eslint-disable no-use-before-define */

import { GradidoUnit, Uuid } from 'shared'
import { BaseEntity, Column, Entity, PrimaryGeneratedColumn } from 'typeorm'
import { GradidoUnitTransformer } from './transformer/GradidoUnitTransformer'
import { UuidTransformer } from './transformer/UuidTransformer'

@Entity('pending_transactions')
export class PendingTransaction extends BaseEntity {
  @PrimaryGeneratedColumn('increment', { unsigned: true })
  id: number

  @Column({ name: 'state', type: 'int', unsigned: true, nullable: false })
  state: number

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
    name: 'user_community_uuid',
    type: 'binary',
    length: 16,
    transformer: UuidTransformer,
    nullable: false,
  })
  userCommunityUuid: Uuid

  @Column({
    name: 'linked_user_id',
    type: 'int',
    unsigned: true,
    nullable: true,
    default: null,
  })
  linkedUserId?: number | null

  @Column({
    name: 'linked_user_gradido_id',
    type: 'binary',
    length: 16,
    transformer: UuidTransformer,
    nullable: false,
  })
  linkedUserGradidoID: Uuid

  @Column({
    name: 'linked_user_name',
    type: 'varchar',
    length: 512,
    nullable: true,
    collation: 'utf8mb4_unicode_ci',
  })
  linkedUserName: string | null

  @Column({
    name: 'linked_user_community_uuid',
    type: 'binary',
    length: 16,
    transformer: UuidTransformer,
    nullable: false,
  })
  linkedUserCommunityUuid: Uuid

  @Column({
    name: 'linked_transaction_id',
    type: 'int',
    unsigned: true,
    nullable: true,
    default: null,
  })
  linkedTransactionId?: number | null
}
