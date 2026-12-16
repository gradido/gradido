// AI-GENERATED — not an architecture reference
import { Connection, createConnection, RowDataPacket } from 'mysql2/promise'
import { upgrade } from '../../migration/migrations/0182-uuids_binary'
import { CONFIG } from '../config'

// One table taken back to the state before 0182, the others are binary already and left alone.
let connection: Connection
const queryFn = async (query: string, values?: unknown[]) =>
  (await connection.query<RowDataPacket[]>(query, values))[0]
const dataTypeOfId = async () =>
  (
    await queryFn(
      `SELECT DATA_TYPE AS dataType FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'creachat_threads' AND COLUMN_NAME = 'id'`,
    )
  )[0].dataType
const insertThread = (id: string) =>
  queryFn(`INSERT INTO creachat_threads (id, user_id, messages) VALUES (${id}, 1, '[]')`)

describe('0182-uuids_binary', () => {
  beforeAll(async () => {
    connection = await createConnection({
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      user: CONFIG.DB_USER,
      password: CONFIG.DB_PASSWORD,
      database: CONFIG.DB_DATABASE,
    })
  })
  beforeEach(async () => {
    await queryFn('DELETE FROM creachat_threads')
  })
  afterEach(async () => {
    await queryFn('DELETE FROM creachat_threads')
    await queryFn('DELETE FROM user_notes')
    await upgrade(queryFn)
  })
  afterAll(async () => {
    await connection.end()
  })

  it('refuses text of 16 characters in a column that is still text, and changes nothing', async () => {
    await queryFn(
      'ALTER TABLE creachat_threads MODIFY id char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL',
    )
    await insertThread("'0123456789abcdef'")

    await expect(upgrade(queryFn)).rejects.toThrow('creachat_threads.id: 1')
    expect(await dataTypeOfId()).toBe('char')
  })

  it('refuses blanks in a column whose empty text means nil', async () => {
    await queryFn(
      'ALTER TABLE user_notes MODIFY subject_community_uuid varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL',
    )
    await queryFn(
      "INSERT INTO user_notes (user_id, subject_kind, subject_community_uuid, subject_uuid, note) VALUES (1, 'group', ' ', UNHEX('6e7f1a2b3c4d4e5f8a9b0c1d2e3f4a5b'), '')",
    )

    await expect(upgrade(queryFn)).rejects.toThrow('user_notes.subject_community_uuid: 1')
  })

  it('takes the 16 bytes of a run that stopped halfway as converted', async () => {
    await queryFn('ALTER TABLE creachat_threads MODIFY id varbinary(36) NOT NULL')
    await insertThread("UNHEX('6e7f1a2b3c4d4e5f8a9b0c1d2e3f4a5b')")

    await upgrade(queryFn)

    expect(await dataTypeOfId()).toBe('binary')
    const [row] = await queryFn('SELECT HEX(id) AS id FROM creachat_threads')
    expect(row.id).toBe('6E7F1A2B3C4D4E5F8A9B0C1D2E3F4A5B')
  })
})
