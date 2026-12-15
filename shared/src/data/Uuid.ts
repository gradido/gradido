import { randomFillSync } from 'node:crypto'
import { inspect } from 'node:util'

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'))
// char code -> nibble, -1 for a character that is no hex digit
const NIBBLE = new Int8Array(128).fill(-1)
for (let i = 0; i < 10; i++) {
  NIBBLE[48 + i] = i
}
for (let i = 0; i < 6; i++) {
  NIBBLE[65 + i] = 10 + i
  NIBBLE[97 + i] = 10 + i
}
// where the two hex digits of each byte start in the 8-4-4-4-12 form
const BYTE_POSITIONS = [0, 2, 4, 6, 9, 11, 14, 16, 19, 21, 24, 26, 28, 30, 32, 34]
const DASH = 45

/**
 * A uuid as the database keeps it: its 16 bytes, after the Uuid of shared-native
 * (src/uuid/Uuid.h). Text only at the edges: `toString()` for the frontend and the log.
 *
 * The conversions are lookup tables in TypeScript, not arnm through Node-API: the call into the
 * addon costs more than the conversion itself (shared/test/uuid.bench.ts).
 */
export class Uuid {
  private constructor(private readonly bytes: Buffer) {}

  public static readonly BINARY_SIZE = 16
  public static readonly STRING_LENGTH = 36
  /** All 16 bytes zero: where a key column needs a value for "none" (a group note's community). */
  public static readonly NIL = new Uuid(Buffer.alloc(Uuid.BINARY_SIZE))

  /** The 8-4-4-4-12 form, any case; null for anything else. */
  public static fromString(text: string): Uuid | null {
    if (
      text.length !== Uuid.STRING_LENGTH ||
      text.charCodeAt(8) !== DASH ||
      text.charCodeAt(13) !== DASH ||
      text.charCodeAt(18) !== DASH ||
      text.charCodeAt(23) !== DASH
    ) {
      return null
    }
    const bytes = Buffer.allocUnsafe(Uuid.BINARY_SIZE)
    for (let i = 0; i < Uuid.BINARY_SIZE; i++) {
      const position = BYTE_POSITIONS[i]
      // a char code of 128 or more reads as undefined, which | turns into 0: checked apart
      const high = NIBBLE[text.charCodeAt(position)] ?? -1
      const low = NIBBLE[text.charCodeAt(position + 1)] ?? -1
      if ((high | low) < 0) {
        return null
      }
      bytes[i] = (high << 4) | low
    }
    return new Uuid(bytes)
  }

  /** For a string already checked at the boundary (uuidBinarySchema); one that is no uuid is a bug. */
  public static parse(text: string): Uuid {
    const uuid = Uuid.fromString(text)
    if (!uuid) {
      throw new TypeError('[Uuid.parse] not a uuid')
    }
    return uuid
  }

  /** Takes the 16 bytes as they are, without copying. */
  public static fromBuffer(bytes: Buffer): Uuid {
    if (bytes.length !== Uuid.BINARY_SIZE) {
      throw new TypeError(`[Uuid.fromBuffer] expected 16 bytes, got ${bytes.length}`)
    }
    return new Uuid(bytes)
  }

  /** A random version 4 uuid, RFC 4122 variant. */
  public static v4(): Uuid {
    const bytes = randomFillSync(Buffer.allocUnsafe(Uuid.BINARY_SIZE))
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    return new Uuid(bytes)
  }

  /** The 8-4-4-4-12 form in lowercase. */
  public toString(): string {
    const b = this.bytes
    return `${HEX[b[0]]}${HEX[b[1]]}${HEX[b[2]]}${HEX[b[3]]}-${HEX[b[4]]}${HEX[b[5]]}-${HEX[b[6]]}${HEX[b[7]]}-${HEX[b[8]]}${HEX[b[9]]}-${HEX[b[10]]}${HEX[b[11]]}${HEX[b[12]]}${HEX[b[13]]}${HEX[b[14]]}${HEX[b[15]]}`
  }

  // JSON.stringify (the log, a cache) and graphql's String scalar both read this
  public toJSON(): string {
    return this.toString()
  }

  // mysql and mysql2 format parameters with sqlstring, which inserts this as it is: a Uuid in a
  // raw sql template or a TypeORM query builder parameter compares with a binary(16) column
  public toSqlString(): string {
    return `X'${this.bytes.toString('hex')}'`
  }

  [inspect.custom](): string {
    return `Uuid(${this.toString()})`
  }

  /** The 16 bytes, not a copy. */
  public get buffer(): Buffer {
    return this.bytes
  }

  /** For a Map or Set: they compare objects by reference, this string by value. Not for output. */
  public get key(): string {
    return this.bytes.toString('latin1')
  }

  /** Version 4 and the RFC 4122 variant, as the npm uuid package's validate() and version() check. */
  public isV4(): boolean {
    return this.bytes[6] >> 4 === 4 && (this.bytes[8] & 0xc0) === 0x80
  }

  public equals(other: Uuid | null | undefined): boolean {
    return !!other && this.bytes.equals(other.bytes)
  }

  /** -1, 0 or 1 by the bytes, the order of the binary(16) column; for Array.prototype.sort. */
  public compare(other: Uuid): number {
    return this.bytes.compare(other.bytes)
  }
}
