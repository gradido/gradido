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
// what node's util.inspect reads, without importing node: Uuid goes to the browser too
const INSPECT: unique symbol = Symbol.for('nodejs.util.inspect.custom')

/**
 * A uuid as the database keeps it: its 16 bytes, after the Uuid of shared-native
 * (src/uuid/Uuid.h). Text only at the edges: `toString()` for the frontend and the log.
 *
 * No Node: the browser loads it through shared/browser. Where a driver wants node's buffer type (database's
 * customUuid and UuidTransformer), it wraps `bytes` without a copy.
 *
 * The conversions are lookup tables in TypeScript, not arnm through Node-API: the call into the
 * addon costs more than the conversion itself (shared/test/uuid.bench.ts).
 */
export class Uuid {
  private constructor(private readonly data: Uint8Array) {}

  public static readonly BINARY_SIZE = 16
  public static readonly STRING_LENGTH = 36
  /** All 16 bytes zero: where a key column needs a value for "none" (a group note's community). */
  public static readonly NIL = new Uuid(new Uint8Array(Uuid.BINARY_SIZE))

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
    const bytes = new Uint8Array(Uuid.BINARY_SIZE)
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

  /** For a string already checked at the boundary (uuidSchema); one that is no uuid is a bug. */
  public static parse(text: string): Uuid {
    const uuid = Uuid.fromString(text)
    if (!uuid) {
      throw new TypeError('[Uuid.parse] not a uuid')
    }
    return uuid
  }

  /**
   * Takes the 16 bytes without copying. Node's buffer type is viewed as a plain Uint8Array, so that every
   * Uuid holds the same kind of array and toEqual compares two of them by their bytes alone.
   */
  public static fromBytes(bytes: Uint8Array): Uuid {
    if (bytes.length !== Uuid.BINARY_SIZE) {
      throw new TypeError(`[Uuid.fromBytes] expected 16 bytes, got ${bytes.length}`)
    }
    return new Uuid(new Uint8Array(bytes.buffer, bytes.byteOffset, Uuid.BINARY_SIZE))
  }

  /** A random version 4 uuid, RFC 4122 variant. */
  public static v4(): Uuid {
    const bytes = crypto.getRandomValues(new Uint8Array(Uuid.BINARY_SIZE))
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    return new Uuid(bytes)
  }

  /** The 8-4-4-4-12 form in lowercase. */
  public toString(): string {
    const b = this.data
    return `${HEX[b[0]]}${HEX[b[1]]}${HEX[b[2]]}${HEX[b[3]]}-${HEX[b[4]]}${HEX[b[5]]}-${HEX[b[6]]}${HEX[b[7]]}-${HEX[b[8]]}${HEX[b[9]]}-${HEX[b[10]]}${HEX[b[11]]}${HEX[b[12]]}${HEX[b[13]]}${HEX[b[14]]}${HEX[b[15]]}`
  }

  // JSON.stringify (the log, a cache) and graphql's String scalar both read this
  public toJSON(): string {
    return this.toString()
  }

  // mysql and mysql2 format parameters with sqlstring, which inserts this as it is: a Uuid in a
  // raw sql template or a TypeORM query builder parameter compares with a binary(16) column
  public toSqlString(): string {
    const b = this.data
    return `X'${HEX[b[0]]}${HEX[b[1]]}${HEX[b[2]]}${HEX[b[3]]}${HEX[b[4]]}${HEX[b[5]]}${HEX[b[6]]}${HEX[b[7]]}${HEX[b[8]]}${HEX[b[9]]}${HEX[b[10]]}${HEX[b[11]]}${HEX[b[12]]}${HEX[b[13]]}${HEX[b[14]]}${HEX[b[15]]}'`
  }

  [INSPECT](): string {
    return `Uuid(${this.toString()})`
  }

  /** The 16 bytes, not a copy. */
  public get bytes(): Uint8Array {
    return this.data
  }

  /** For a Map or Set: they compare objects by reference, this string by value. Not for output. */
  public get key(): string {
    const b = this.data
    return String.fromCharCode(
      b[0],
      b[1],
      b[2],
      b[3],
      b[4],
      b[5],
      b[6],
      b[7],
      b[8],
      b[9],
      b[10],
      b[11],
      b[12],
      b[13],
      b[14],
      b[15],
    )
  }

  /** Version 4 and the RFC 4122 variant, as the npm uuid package's validate() and version() check. */
  public isV4(): boolean {
    return this.data[6] >> 4 === 4 && (this.data[8] & 0xc0) === 0x80
  }

  // a loop: Uuid holds no node buffer, and in node the loop beats its native equals (measured)
  public equals(other: Uuid | null | undefined): boolean {
    if (!other) {
      return false
    }
    for (let i = 0; i < Uuid.BINARY_SIZE; i++) {
      if (this.data[i] !== other.data[i]) {
        return false
      }
    }
    return true
  }

  /** -1, 0 or 1 by the bytes, the order of the binary(16) column; for Array.prototype.sort. */
  public compare(other: Uuid): number {
    for (let i = 0; i < Uuid.BINARY_SIZE; i++) {
      const difference = this.data[i] - other.data[i]
      if (difference !== 0) {
        return difference < 0 ? -1 : 1
      }
    }
    return 0
  }
}
