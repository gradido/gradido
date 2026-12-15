import { Uuid } from 'shared'
import { ValueTransformer } from 'typeorm'

/** A binary(16) uuid column as Uuid; the column is declared `type: 'binary', length: 16`. */
export const UuidTransformer: ValueTransformer = {
  to: (uuid: Uuid | null | undefined): Buffer | null | undefined =>
    uuid ? uuid.buffer : uuid,
  from: (bytes: Buffer | null): Uuid | null => (bytes ? Uuid.fromBuffer(bytes) : null),
}
