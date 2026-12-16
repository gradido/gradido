// The uuid columns from text, 36 characters in a char or varchar, to their 16 bytes in a
// binary(16): less than half the room in the row and in every index over them, and a comparison
// of bytes instead of one under a collation. The code holds them as Uuid (shared) and spells
// them out only for the frontend and the log.
//
// Per table: MODIFY the columns to varbinary(36), which keeps the characters and the indexes;
// one UPDATE turns them into their bytes; MODIFY to binary(16). In the database alone, nothing
// travels to Node.js, so one UPDATE per table rather than batches of rows.
//
// A value that is no uuid would turn into garbage or into 16 zero bytes, so every table is
// checked first and nothing changes while one is found. DDL does not roll back: the steps are
// written so that a run that stopped halfway can be started again (a column already binary is
// left alone, a value already 16 bytes long is not converted twice).

// collation: where the column's differs from its table's other uuid columns
// emptyAsNil: the column holds '' for "none" (a group note's community, 0167), which becomes the
// nil uuid, 16 zero bytes -- the column is part of the primary key, so it cannot be NULL
type Column = {
  name: string
  type: 'char' | 'varchar'
  nullable: boolean
  collation?: string
  emptyAsNil?: true
}

// frozen: the columns as migration 0181 left them
const UUID_COLUMNS: Record<string, { collation: string; columns: Column[] }> = {
  chat_conversations: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'conversation_uuid', type: 'char', nullable: false },
      { name: 'home_community_uuid', type: 'char', nullable: true },
      { name: 'created_by_community_uuid', type: 'char', nullable: false },
      { name: 'created_by_gradido_id', type: 'char', nullable: false },
    ],
  },
  chat_conversation_members: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'community_uuid', type: 'char', nullable: false },
      { name: 'gradido_id', type: 'char', nullable: false },
    ],
  },
  chat_messages: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'message_uuid', type: 'char', nullable: false },
      { name: 'sender_community_uuid', type: 'char', nullable: false },
      { name: 'sender_gradido_id', type: 'char', nullable: false },
      { name: 'forwarded_from_community_uuid', type: 'char', nullable: true },
      { name: 'forwarded_from_gradido_id', type: 'char', nullable: true },
      { name: 'reply_to_message_uuid', type: 'char', nullable: true },
    ],
  },
  chat_message_images: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'image_uuid', type: 'char', nullable: false },
      { name: 'message_uuid', type: 'char', nullable: false },
    ],
  },
  chat_message_reactions: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'community_uuid', type: 'char', nullable: false },
      { name: 'gradido_id', type: 'char', nullable: false },
    ],
  },
  communities: {
    collation: 'utf8mb4_general_ci',
    columns: [{ name: 'community_uuid', type: 'char', nullable: false }],
  },
  creachat_threads: {
    collation: 'utf8mb4_unicode_ci',
    columns: [{ name: 'id', type: 'char', nullable: false }],
  },
  crea_records: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'record_uuid', type: 'char', nullable: false },
      { name: 'community_uuid', type: 'char', nullable: true },
    ],
  },
  event_matching_arrivals: {
    collation: 'utf8mb4_unicode_ci',
    columns: [{ name: 'matching_entry_uuid', type: 'char', nullable: false }],
  },
  foreign_member_avatar_dates: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'community_uuid', type: 'varchar', nullable: false },
      { name: 'gradido_id', type: 'varchar', nullable: false },
    ],
  },
  matching_entries: {
    collation: 'utf8mb4_unicode_ci',
    columns: [{ name: 'uuid', type: 'char', nullable: false }],
  },
  pending_transactions: {
    collation: 'utf8mb4_general_ci',
    columns: [
      { name: 'user_gradido_id', type: 'char', nullable: false },
      { name: 'user_community_uuid', type: 'char', nullable: false },
      { name: 'linked_user_gradido_id', type: 'char', nullable: false },
      { name: 'linked_user_community_uuid', type: 'char', nullable: false },
    ],
  },
  transactions: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'user_community_uuid', type: 'char', nullable: true },
      { name: 'user_gradido_id', type: 'char', nullable: false },
      { name: 'linked_user_community_uuid', type: 'char', nullable: true },
      { name: 'linked_user_gradido_id', type: 'char', nullable: true },
    ],
  },
  users: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'gradido_id', type: 'char', nullable: false },
      { name: 'community_uuid', type: 'varchar', nullable: false, collation: 'utf8mb4_general_ci' },
    ],
  },
  user_favorites: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'favorite_community_uuid', type: 'varchar', nullable: false },
      { name: 'favorite_gradido_id', type: 'varchar', nullable: false },
    ],
  },
  user_kept_pictures: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'subject_community_uuid', type: 'varchar', nullable: false },
      { name: 'subject_gradido_id', type: 'varchar', nullable: false },
    ],
  },
  user_notes: {
    collation: 'utf8mb4_unicode_ci',
    columns: [
      { name: 'subject_community_uuid', type: 'varchar', nullable: false, emptyAsNil: true },
      { name: 'subject_uuid', type: 'varchar', nullable: false },
    ],
  },
}

const UUID_PATTERN = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'

type QueryFn = (query: string, values?: any[]) => Promise<Array<any>>

const nullability = (column: Column) => (column.nullable ? 'NULL DEFAULT NULL' : 'NOT NULL')
const NIL = "UNHEX('00000000000000000000000000000000')"

// the columns of a table that are not binary yet
async function columnsToConvert(queryFn: QueryFn, table: string, dataTypes: string[]) {
  const rows: { name: string; dataType: string }[] = await queryFn(
    `SELECT COLUMN_NAME AS name, DATA_TYPE AS dataType FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND DATA_TYPE IN (?)`,
    [table, dataTypes],
  )
  const dataTypeOf = new Map(rows.map((row) => [row.name, row.dataType]))
  return UUID_COLUMNS[table].columns.flatMap((column) => {
    const dataType = dataTypeOf.get(column.name)
    return dataType ? [{ ...column, dataType }] : []
  })
}

export async function upgrade(queryFn: QueryFn) {
  const pending: [string, Column[]][] = []
  const invalid: string[] = []
  for (const table of Object.keys(UUID_COLUMNS)) {
    const columns = await columnsToConvert(queryFn, table, ['char', 'varchar', 'varbinary'])
    if (!columns.length) {
      continue
    }
    pending.push([table, columns])
    // a varbinary column is from a run that stopped halfway: its values may be bytes already;
    // in a char or varchar column 16 bytes are text like any other and have to be a uuid
    const counts = columns
      .map(
        (c) =>
          `SUM(\`${c.name}\` IS NOT NULL${c.dataType === 'varbinary' ? ` AND LENGTH(\`${c.name}\`) <> 16` : ''}${c.emptyAsNil ? ` AND LENGTH(\`${c.name}\`) <> 0` : ''} AND CAST(\`${c.name}\` AS CHAR) NOT RLIKE '${UUID_PATTERN}') AS \`${c.name}\``,
      )
      .join(', ')
    const [row] = await queryFn(`SELECT ${counts} FROM \`${table}\``)
    for (const column of columns) {
      if (Number(row[column.name] ?? 0) > 0) {
        invalid.push(`${table}.${column.name}: ${row[column.name]}`)
      }
    }
  }
  if (invalid.length) {
    throw new Error(`values that are no uuid, nothing was changed: ${invalid.join(', ')}`)
  }

  for (const [table, columns] of pending) {
    const each = (f: (column: Column) => string) => columns.map(f).join(', ')
    await queryFn(
      `ALTER TABLE \`${table}\` ${each((c) => `MODIFY \`${c.name}\` varbinary(36) ${nullability(c)}`)}`,
    )
    await queryFn(
      `UPDATE \`${table}\` SET ${each(
        (c) =>
          `\`${c.name}\` = ${c.emptyAsNil ? `IF(\`${c.name}\` = '', ${NIL}, ` : ''}IF(LENGTH(\`${c.name}\`) = 36, UNHEX(REPLACE(\`${c.name}\`, '-', '')), \`${c.name}\`)${c.emptyAsNil ? ')' : ''}`,
      )}`,
    )
    await queryFn(
      `ALTER TABLE \`${table}\` ${each((c) => `MODIFY \`${c.name}\` binary(16) ${nullability(c)}`)}`,
    )
  }
}

export async function downgrade(queryFn: QueryFn) {
  for (const table of Object.keys(UUID_COLUMNS)) {
    const columns = await columnsToConvert(queryFn, table, ['binary', 'varbinary'])
    if (!columns.length) {
      continue
    }
    const each = (f: (column: Column) => string) => columns.map(f).join(', ')
    await queryFn(
      `ALTER TABLE \`${table}\` ${each((c) => `MODIFY \`${c.name}\` varbinary(36) ${nullability(c)}`)}`,
    )
    await queryFn(
      `UPDATE \`${table}\` SET ${each(
        (c) =>
          `\`${c.name}\` = ${c.emptyAsNil ? `IF(\`${c.name}\` = ${NIL}, '', ` : ''}IF(LENGTH(\`${c.name}\`) = 16, LOWER(INSERT(INSERT(INSERT(INSERT(HEX(\`${c.name}\`), 9, 0, '-'), 14, 0, '-'), 19, 0, '-'), 24, 0, '-')), \`${c.name}\`)${c.emptyAsNil ? ')' : ''}`,
      )}`,
    )
    const { collation } = UUID_COLUMNS[table]
    await queryFn(
      `ALTER TABLE \`${table}\` ${each(
        (c) =>
          `MODIFY \`${c.name}\` ${c.type}(36) CHARACTER SET utf8mb4 COLLATE ${c.collation ?? collation} ${nullability(c)}`,
      )}`,
    )
  }
}
