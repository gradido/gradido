import { Uuid } from 'shared'
import { ValueTransformer } from 'typeorm'

/** A binary(16) uuid column as Uuid; the column is declared `type: 'binary', length: 16`. */
export const UuidTransformer: ValueTransformer = {
  // mysql2 sends a Buffer as binary, a plain Uint8Array not: a view on the same bytes
  to: (uuid: Uuid | null | undefined): Buffer | null | undefined =>
    uuid ? Buffer.from(uuid.bytes.buffer, uuid.bytes.byteOffset, Uuid.BINARY_SIZE) : uuid,
  from: (bytes: Buffer | null): Uuid | null => (bytes ? Uuid.fromBytes(bytes) : null),
}
