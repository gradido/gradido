/// <reference types="node" />

/**
 * Hand-written declarations for the Node-API addon in `napi/`, plus the enum tables in
 * `types/` that `index.cjs` merges into the same module.
 *
 * The C side is not vendored any more: `gradido-blockchain-core` is a zig package declared
 * in `build.zig.zon`, and the general-purpose half of it -- the arena allocator, the timer,
 * the duration and hex/uuid conversions -- lives in `arnm`. Header references below name
 * the file inside whichever of the two owns it.
 *
 * Result codes surfaced as `error.name` therefore read `ARNM_*` (arnm/result.h) or
 * `GRD_ERROR_PB_*` (gradido_blockchain_core/result.h), never the old `GRD_*` general ones.
 */

/**
 * gradido_blockchain_core/data/unit.h
 */

/**
 * Returns the decay start time as a JavaScript Date object.
 */
export function getDecayStartTime(): Date
export function getDecayRespiteCent(): bigint

/**
 * Calculates decay for a given BigInt value over a duration in seconds.
 * @param value - The BigInt value to decay (in gdd units)
 * @param seconds - The duration in seconds
 * @returns The decayed BigInt value (in gdd units)
 */
export function calculateDecay(value: bigint, seconds: bigint): bigint

/**
 * Converts a string to a BigInt value.
 * @param str - The string to convert
 * @returns The BigInt value
 */
export function gradidoUnitFromString(str: string): bigint

/**
 * Converts a BigInt value to a string.
 * @param value - The BigInt value to convert
 * @param precision - The number of decimal places to include (max/default: 4)
 * @returns The string representation of the BigInt value
 */
export function gradidoUnitToString(value: bigint, precision?: number): string

/**
 * Rounds gradido units to a specified number of decimal places.
 * @param value - The BigInt value to round (in gdd units)
 * @param places - The number of decimal places to round to
 * @returns The rounded BigInt value (in gdd units)
 */
export function toDecimalPlaces(value: bigint, places: number): bigint

/**
 * C function declarations for arnm_duration_string are found in
 * arnm/duration.h
 */

/**
 * Converts a duration in nanoseconds to a string (for debugging purposes).
 * @param duration - The duration in nanoseconds
 * @param precision - The number of decimal places to include (max/default: 4)
 * @returns The string representation of the duration
 */
export function durationToString(duration: bigint, precision?: number): string

/**
 * arnm/converter.h: arnm_uuid_from_string_with_known_size / arnm_uuid_to_string.
 * Slower than the lookup tables of Uuid in shared (napi call and buffer allocation cost more
 * than the conversion), see shared/test/uuid.bench.ts; kept for C++ parity.
 */

/** The 16 bytes of a uuid in the 8-4-4-4-12 form, any case; null for anything else. */
export function uuidFromString(uuid: string): Buffer | null
/** The 8-4-4-4-12 form in lowercase. @throws TypeError if uuid is not 16 bytes */
export function uuidToString(uuid: Uint8Array): string

/**
 * C function declarations for grdc_sign_key_pair are found in
 * gradido_blockchain_core/crypto/sign.h
 */

/**
 * Derive the master key pair of a SLIP-10 tree from a seed.
 *
 * @param seed - between 16 and 64 bytes, the SLIP-10 range; anything else is refused
 * @returns 96 bytes: 32 bytes seed, 32 bytes public key, 32 bytes chain code
 */
export function signKeyPairGenerateFromSeed(seed: Uint8Array): Uint8Array

/**
 * @param parentKeyPair - the 96 bytes a previous derivation returned
 * @param index - the plain index, < 0x80000000. Derivation is always hardened; the
 *   hardening bit is set by the core, so passing it here is an error.
 */
export function signKeyPairDerive(parentKeyPair: Uint8Array, index: number): Uint8Array

/**
 * @param parentKeyPair - the 96 bytes a previous derivation returned
 * @param uuid - 16 bytes, a uuid in its raw binary form
 */
export function signKeyPairDeriveUuid(parentKeyPair: Uint8Array, uuid: Uint8Array): Uint8Array

/**
 * Derive an account child key from community seed and user UUID.
 *
 * Performs a full derivation path starting from the community root seed,
 * deriving through the user UUID to arrive at a specific account key. The
 * account_index selects the account within the user's hierarchy, starting
 * from 1. This combines community, user, and account context into a single
 * deterministic key.
 *
 * @param communitySeed - 32-byte community root seed in raw binary form
 * @param userUuid - user uuid in raw uuid form (16 bytes)
 * @param accountNumber - account number of user, starting with 1 (contribution account), < 0x80000000, defaults to 1
 * @returns Buffer containing 32 Bytes seed, 32 Bytes Public Key which together are the private Key and 32 Bytes chain code needed for key derivations
 */
export function signKeyPairDeriveAccountFromCommunity(
  communitySeed: Uint8Array,
  userUuid: Uint8Array,
  accountNumber?: number,
): Uint8Array

/**
 * C function declarations for grdc_hash are found in
 * gradido_blockchain_core/crypto/hash.h
 */

export function hashGeneric(data: Uint8Array): Uint8Array
/**
 * The generic hash (BLAKE2b, 32 bytes) as base64. A string is hashed as its UTF-8 bytes.
 * @throws if data is neither a string nor a Uint8Array
 */
export function hashGenericBase64(data: string | Uint8Array): string
/**
 * Verifies a detached Ed25519 signature (crypto_sign_verify_detached).
 * @param signature - 64 bytes; another size throws, check it where it comes in
 * @param publicKey - 32 bytes; another size throws
 */
export function signatureVerify(
  message: Uint8Array,
  signature: Uint8Array,
  publicKey: Uint8Array,
): boolean

/** A key pair's bytes as copies; `privateKey` is null when the pair has only a public key. */
export type KeyPairBuffers = { publicKey: Buffer; privateKey: Buffer | null }
export type KeyPairHex = { publicKey: string; privateKey: string | null }

/**
 * Why decrypting failed: the bytes are too short to be a ciphertext, they start with a format
 * byte other than the one expected, or the MAC did not match (altered, or the wrong keys).
 */
export type DecryptError = NativeError & {
  name: 'MalformedCiphertext' | 'UnknownVersion' | 'DecryptFailed'
}

/**
 * Both key pair classes, and HomeCommunityNative with its two, keep a private key in memory
 * from sodium_malloc, guarded and on pages of its own: 4 kernel memory mappings per key. A
 * process has about 65000 of them (Linux vm.max_map_count), shared with everything else, so at
 * most about 16000 key pairs with private key can be alive at once; past that the process dies
 * out of memory. Their memory is freed
 * only after a GC, asynchronously, so a synchronous loop creating them piles them up even when
 * none stays reachable. Meant for the few long-lived key pairs, not one per user in a loop.
 * Key pairs with only a public key are not affected.
 */

/**
 * An Ed25519 key pair (libsodium crypto_sign) whose bytes stay on the native side; sign and
 * verify do not copy them across. Plain libsodium keys, not SLIP-10 -- the derivation tree is
 * `signKeyPairGenerateFromSeed` and the other `signKeyPair*` functions, and from the same seed
 * the two give different keys.
 *
 * Programmer errors throw: arguments of the wrong type or size, a private key that does not
 * belong to the public key, `sign` or a private key export on a pair without private key.
 */
export class Ed25519KeyPair {
  /** random without a seed; with a seed of 32 bytes deterministic (crypto_sign_seed_keypair) */
  public static generate(seed?: Uint8Array): Ed25519KeyPair

  /**
   * @param publicKey - 32 bytes
   * @param privateKey - 32 bytes, the seed; checked against publicKey
   */
  public constructor(publicKey: Uint8Array, privateKey?: Uint8Array)

  public hasPrivateKey(): boolean

  /** @returns the 64 bytes detached signature */
  public sign(message: Uint8Array): Buffer
  /** @param signature - 64 bytes; another size throws, check it where it comes in */
  public verify(message: Uint8Array, signature: Uint8Array): boolean
  /**
   * The same public key, with or without private key on either side: a private key a pair
   * holds always belongs to its public key.
   * @param other - an Ed25519KeyPair, or a public key of 32 bytes
   */
  public equals(other: Ed25519KeyPair | Uint8Array): boolean

  public toBuffer(): KeyPairBuffers
  public toHex(): KeyPairHex
  public publicKeyToBuffer(): Buffer
  public publicKeyToHex(): string
  /** 32 bytes, the seed */
  public privateKeyToBuffer(): Buffer
  public privateKeyToHex(): string
}

/**
 * An X25519 key pair (libsodium crypto_box) whose bytes stay on the native side, for
 * authenticated encryption.
 *
 * `encrypt`/`decrypt` run between this pair, which needs its private key, and a peer that
 * carries only its public key: a peer with a private key throws, so the two cannot be swapped.
 * `encryptSecret`/`decryptSecret` are for this pair alone (a secret it keeps, e.g. in the
 * database): XChaCha20-Poly1305 with a key derived from the private key.
 *
 * A ciphertext is one format byte (1 for encrypt, 2 for encryptSecret), a random 24 bytes
 * nonce, then the encrypted payload with its 16 bytes MAC -- payload size + 41 bytes.
 * encrypt takes the payload as a string (UTF-8) and decrypt hands it back as one;
 * encryptSecret and decryptSecret stay with bytes on both sides.
 *
 * Programmer errors throw, as with Ed25519KeyPair; a ciphertext that does not decrypt is an
 * expected failure and comes back as a Result.
 */
export class X25519KeyPair {
  /** random without a seed; with a seed of 32 bytes deterministic (crypto_box_seed_keypair) */
  public static generate(seed?: Uint8Array): X25519KeyPair

  /**
   * @param publicKey - 32 bytes
   * @param privateKey - 32 bytes, checked against publicKey
   */
  public constructor(publicKey: Uint8Array, privateKey?: Uint8Array)

  public hasPrivateKey(): boolean

  /** @param recipient - with public key only */
  public encrypt(payload: string, recipient: X25519KeyPair): Buffer
  /** @param sender - with public key only */
  public decrypt(box: Uint8Array, sender: X25519KeyPair): Result<string, DecryptError>

  public encryptSecret(payload: Uint8Array): Buffer
  public decryptSecret(box: Uint8Array): Result<Buffer, DecryptError>

  /**
   * The same public key, with or without private key on either side: a private key a pair
   * holds always belongs to its public key.
   * @param other - an X25519KeyPair, or a public key of 32 bytes
   */
  public equals(other: X25519KeyPair | Uint8Array): boolean

  public toBuffer(): KeyPairBuffers
  public toHex(): KeyPairHex
  public publicKeyToBuffer(): Buffer
  public publicKeyToHex(): string
  public privateKeyToBuffer(): Buffer
  public privateKeyToHex(): string
}

/**
 * The two key pairs of the home community, on the native side: the Ed25519 one it signs with
 * and the X25519 one it encrypts with, both with private key. The methods are those of
 * Ed25519KeyPair and X25519KeyPair, with the same arguments, results and errors, one call each;
 * the private keys never come back to JavaScript, there is no export for them.
 *
 * The TypeScript HomeCommunity of `shared` holds the one instance and forwards to it.
 */
export class HomeCommunityNative {
  /**
   * 32 bytes each; privateKey is the Ed25519 seed. Each private key is checked against its
   * public key.
   */
  public constructor(
    publicKey: Uint8Array,
    privateKey: Uint8Array,
    publicEncryptionKey: Uint8Array,
    privateEncryptionKey: Uint8Array,
  )

  /** @returns the 64 bytes detached signature */
  public sign(message: Uint8Array): Buffer
  /** @param signature - 64 bytes; another size throws, check it where it comes in */
  public verify(message: Uint8Array, signature: Uint8Array): boolean

  /** @param recipient - with its public key only */
  public encrypt(payload: string, recipient: X25519KeyPair): Buffer
  /** @param sender - with its public key only */
  public decrypt(box: Uint8Array, sender: X25519KeyPair): Result<string, DecryptError>
  public encryptSecret(payload: Uint8Array): Buffer
  public decryptSecret(box: Uint8Array): Result<Buffer, DecryptError>

  /**
   * encrypt, and the generic hash (BLAKE2b, 32 bytes, as hashGeneric) over the resulting bytes.
   * @param recipient - with its public key only
   * @returns box: the ciphertext, hash: its generic hash as base64
   */
  public encryptAndHash(payload: string, recipient: X25519KeyPair): { box: Buffer; hash: string }

  /**
   * decrypt, and the generic hash (BLAKE2b, 32 bytes, as hashGeneric) over the bytes of box.
   * @param sender - with its public key only
   * @returns payload: the plaintext, hash: the generic hash of box as base64
   */
  public decryptAndHash(
    box: Uint8Array,
    sender: X25519KeyPair,
  ): Result<{ payload: string; hash: string }, DecryptError>
}

/**
 * Gradido Blockchain Core – Enum Type Definitions
 *
 * These types mirror the C enum definitions from the blockchain core,
 * ensuring type safety across TypeScript, NAPI, and Bun FFI bindings.
 *
 * Each enum consists of:
 * - A readonly const array containing all valid string values (serves as
 *   the single source of truth and enables runtime validation)
 * - A TypeScript union type derived from that array (for compile‑time checks)
 * - A type guard function `isGrdt*Type(input)` that checks at runtime whether
 *   a given string is a valid member of the enum
 *
 * The indices of the arrays match the integer values of the corresponding
 * C enums, allowing direct bidirectional mapping between strings and integers
 * via the `grdt*ToString` helper functions declared below.
 *
 * Usage as function parameter:
 *   import { GrdtTransactionType } from 'shared-native'
 *   function processTransaction(type: GrdtTransactionType) {
 *     // TypeScript ensures only valid transaction type strings can be passed
 *   }
 *   processTransaction('GRDT_TRANSACTION_CREATION') // OK
 *   processTransaction('INVALID_TYPE')               // TypeScript error
 *
 * Usage with runtime validation:
 *   import { GRDT_TRANSACTION_TYPES, isGrdtTransactionType } from 'shared-native'
 *   if (isGrdtTransactionType(someString)) {
 *     // someString is now typed as GrdtTransactionType
 *   }
 *   const index = GRDT_TRANSACTION_TYPES.indexOf(someString) // → C enum value
 */
export const GRDT_ADDRESS_TYPES: readonly [
  'GRDT_ADDRESS_NONE',
  'GRDT_ADDRESS_COMMUNITY_HUMAN',
  'GRDT_ADDRESS_COMMUNITY_GMW',
  'GRDT_ADDRESS_COMMUNITY_AUF',
  'GRDT_ADDRESS_COMMUNITY_PROJECT',
  'GRDT_ADDRESS_SUBACCOUNT',
  'GRDT_ADDRESS_CRYPTO_ACCOUNT',
  'GRDT_ADDRESS_DEFERRED_TRANSFER',
]

export type GrdtAddressType = (typeof GRDT_ADDRESS_TYPES)[number]
export function isGrdtAddressType(input: string): input is GrdtAddressType

export const GRDT_CROSS_GROUP_TYPES: readonly [
  'GRDT_CROSS_GROUP_LOCAL',
  'GRDT_CROSS_GROUP_INBOUND',
  'GRDT_CROSS_GROUP_OUTBOUND',
  'GRDT_CROSS_GROUP_CROSS',
]

export type GrdtCrossGroupType = (typeof GRDT_CROSS_GROUP_TYPES)[number]
export function isGrdtCrossGroupType(input: string): input is GrdtCrossGroupType

export const GRDT_LEDGER_ANCHOR_TYPES: readonly [
  'GRDT_LEDGER_ANCHOR_UNSPECIFIED',
  'GRDT_LEDGER_ANCHOR_IOTA_MESSAGE_ID', // not used any more, but stay for not disturbing indices
  'GRDT_LEDGER_ANCHOR_HIERO_TRANSACTION_ID',
  'GRDT_LEDGER_ANCHOR_LEGACY_GRADIDO_DB_TRANSACTION_ID',
  'GRDT_LEDGER_ANCHOR_NODE_TRIGGER_TRANSACTION_ID',
  'GRDT_LEDGER_ANCHOR_LEGACY_GRADIDO_DB_COMMUNITY_ID',
  'GRDT_LEDGER_ANCHOR_LEGACY_GRADIDO_DB_USER_ID',
  'GRDT_LEDGER_ANCHOR_LEGACY_GRADIDO_DB_CONTRIBUTION_ID',
  'GRDT_LEDGER_ANCHOR_LEGACY_GRADIDO_DB_TRANSACTION_LINK_ID',
]

export type GrdtLedgerAnchorType = (typeof GRDT_LEDGER_ANCHOR_TYPES)[number]
export function isGrdtLedgerAnchorType(input: string): input is GrdtLedgerAnchorType

export const GRDT_MEMO_KEY_TYPES: readonly [
  'GRDT_MEMO_KEY_SHARED_SECRET',
  'GRDT_MEMO_KEY_COMMUNITY_SECRET',
  'GRDT_MEMO_KEY_PLAIN',
]

export type GrdtMemoKeyType = (typeof GRDT_MEMO_KEY_TYPES)[number]
export function isGrdtMemoKeyType(input: string): input is GrdtMemoKeyType

export const GRDT_TRANSACTION_TYPES: readonly [
  'GRDT_TRANSACTION_NONE',
  'GRDT_TRANSACTION_CREATION',
  'GRDT_TRANSACTION_TRANSFER',
  'GRDT_TRANSACTION_COMMUNITY_FRIENDS_UPDATE',
  'GRDT_TRANSACTION_REGISTER_ADDRESS',
  'GRDT_TRANSACTION_DEFERRED_TRANSFER',
  'GRDT_TRANSACTION_COMMUNITY_ROOT',
  'GRDT_TRANSACTION_REDEEM_DEFERRED_TRANSFER',
  'GRDT_TRANSACTION_TIMEOUT_DEFERRED_TRANSFER',
]

export type GrdtTransactionType = (typeof GRDT_TRANSACTION_TYPES)[number]
export function isGrdtTransactionType(input: string): input is GrdtTransactionType

// type helpers, used to test if TypeScript Enums and C-Enums are identical
export function grdtAddressToString(addressType: number): string
export function grdtCrossGroupToString(addressType: number): string
export function grdtLedgerAnchorToString(addressType: number): string
export function grdtMemoKeyToString(addressType: number): string
export function grdtTransactionToString(addressType: number): string

/**
 * The error carried by a VoidResult is a plain object, not an `Error` instance: it crosses
 * from C as a name and a message rather than being thrown.
 */
export type NativeError = Error

/**
 * What a failing `validate()` reports. `actual` and `expected` are filled in only where the
 * check that failed had two values to name.
 */
export type ErrorDetails = NativeError & { actual?: string; expected?: string }

export type Result<T, E = NativeError> = { success: true; value: T } | { success: false; error: E }
export type VoidResult<E = NativeError> = { success: true } | { success: false; error: E }

export class LedgerAnchor {
  public static createFromHieroTransactionId(
    transactionValidStart: { seconds: bigint; nanos?: number },
    hieroAccountId: { accountNum: bigint; shardNum?: bigint; realmNum?: bigint },
  ): LedgerAnchor
  public getType(): GrdtLedgerAnchorType
  public isLegacy(): boolean
  public isNodeTrigger(): boolean
  public isHieroTransactionId(): boolean
  public getLegacyId(): bigint
  public getNodeTriggerId(): bigint
  public getHieroTransactionId(): string | null
}

export class NativeCompleteTransaction {
  /**
   * @param serialized - a serialized ConfirmedTransaction protobuf
   * @param communityUuid - the uuid of the community the transaction belongs to, either raw
   *   (16 bytes) or in canonical 8-4-4-4-12 form (36 characters)
   */
  public initFromProtobuf(serialized: Uint8Array, communityUuid: Uint8Array | string): VoidResult
  /**
   * @param verifySignatures - defaults to true; false skips signature verification and checks
   *   only the structure
   */
  public validate(verifySignatures?: boolean): VoidResult<ErrorDetails>
  public getConfirmedAt(): Date
  public getCreatedAt(): Date
  public getLedgerAnchor(): LedgerAnchor
  public getSenderPublicKey(): Uint8Array | null
  public getRecipientPublicKey(): Uint8Array | null
  /** the 16 bytes of the uuid */
  public getSenderCommunityUuid(): Buffer | null
  /** the 16 bytes of the uuid */
  public getRecipientCommunityUuid(): Buffer | null
  public getRegisteredAccount(): Uint8Array | null
  // return 0 if tx type hasn't amount
  public getAmount(): bigint
  /**
   * @param publicKey - raw (32 bytes) or as a 64 character hex string
   */
  public getAccountBalanceForPublicKey(
    publicKey: Uint8Array | string,
  ): { balance: bigint; publicKey: Uint8Array; coinCommunityUuid: Buffer } | null
  public getTransactionType(): GrdtTransactionType
  public getTargetDate(): Date | null
  public getTimeoutDuration(): bigint
}

/**
 * A high-precision monotonic timer for simple performance measurements.
 *
 * This timer captures a reference point in time upon creation or reset, and allows
 * formatting the elapsed time since that reference point as a human-readable string.
 * It automatically selects the most appropriate time unit for the duration.
 *
 * @example
 * ```ts
 * const timer = new MonotonicTimer()
 *
 * // Perform some expensive operation...
 * doHeavyWork()
 *
 * console.log(timer) // "1.2345 ms" (implicitly calls toString)
 * console.log(timer.toString()) // "1.2345 ms"
 * console.log(`Time: ${timer}`) // "Time: 1.2345 ms"
 * ```
 */
export class MonotonicTimer {
  /**
   * Captures the current monotonic time as a reference point.
   *
   * The timer starts measuring from this moment. Subsequent calls to `toString()`
   * will report the elapsed time since this instant.
   */
  public constructor()

  /**
   * Resets the timer by capturing a new reference point.
   *
   * After calling `reset()`, subsequent calls to `toString()` will measure
   * elapsed time from this new moment. This is useful for measuring multiple
   * independent tasks with the same timer instance.
   *
   * @example
   * ```ts
   * const timer = new MonotonicTimer()
   * doTask1()
   * console.log(`Task 1: ${timer}`) // "Task 1: 42.1234 ms"
   *
   * timer.reset()
   * doTask2()
   * console.log(`Task 2: ${timer}`) // "Task 2: 15.6789 ms"
   * ```
   */
  public reset(): void

  /**
   * Formats the elapsed time since the last reset or creation as a human-readable string.
   *
   * The function automatically selects the most appropriate unit based on the duration.
   * Values are always formatted with 4 decimal places of precision.
   *
   * @returns A string representation of the elapsed time (e.g., `"123.4567 ms"`)
   *
   * @example
   * ```ts
   * const timer = new MonotonicTimer()
   * await new Promise(resolve => setTimeout(resolve, 150))
   *
   * console.log(timer.toString()) // "150.0234 ms"
   * console.log(`${timer}`)       // "150.0234 ms" (implicit conversion)
   * ```
   */
  public toString(): string
}

/**
 * rust-image-ffi {@link https://github.com/gradido/rust-image-ffi}, C function declarations in
 * its `rust_image_ffi.h`. The object is a prebuild, fetched by zig and pinned in build.zig.zon.
 */

export type ImageFormat = 'jpeg' | 'png' | 'webp'

export interface ReencodeImageOptions {
  /**
   * The byte budget: the most the re-encoded picture may take. One that needs more is answered
   * with `RIMG_ERR_BUFFER_TOO_SMALL`. It is a limit, not a reservation: the memory taken follows
   * the size the picture's header says, up to this.
   */
  maxOutputBytes: number
  /** Which formats may come in. Default: `['jpeg']` — every format is one more decoder reading hostile bytes. */
  inputFormats?: ImageFormat[]
  /** Default: `'jpeg'` */
  outputFormat?: 'jpeg' | 'png'
  /** Limits on the picture as stored, before orientation. 0 means no limit. Default: 8192 */
  maxWidth?: number
  maxHeight?: number
  /** 0 means no limit. Default: 16 000 000 */
  maxPixels?: number
  /** What decoding may allocate for pixels. 0 means no limit. Default: 128 MiB */
  maxAllocBytes?: number
  /**
   * 1 to 100, only for JPEG output. Default: 85. With `jpegQualityFromInput`, which is the
   * default, it is the highest quality that is used rather than the one that always is.
   */
  jpegQuality?: number
  /**
   * A JPEG is not encoded at a higher quality than it came in with: the quality is the lower of
   * `jpegQuality` and the input's (`inputJpegQuality`). More than the input's quality buys no
   * picture, only bytes. Where the input's quality is unknown — a PNG, a WebP — `jpegQuality`
   * is used. false: always `jpegQuality`. Only for JPEG output. Default: true
   */
  jpegQualityFromInput?: boolean
  /**
   * Store color at half resolution in both directions (4:2:0), as cameras and browsers do.
   * false: full resolution (4:4:4), a third larger and sharper at colored edges — for drawings
   * and text rather than photos. Only for JPEG output. Default: true
   */
  jpegSubsampling?: boolean
  /** Turn the pixels the way the EXIF orientation says; the tag itself never survives. Default: true */
  applyOrientation?: boolean
  /** [red, green, blue] that transparent pixels are laid over for JPEG output. Default: white */
  background?: [number, number, number]
}

export interface ReencodedImage {
  data: Buffer
  inputFormat: ImageFormat
  /** Width and height of the picture as it was encoded, after orientation */
  width: number
  height: number
  /** The input carries an alpha channel */
  hasAlpha: boolean
  /**
   * For a JPEG: the quality, 1 to 100, whose standard quantization tables are nearest the ones
   * in the file — the number a browser or libjpeg wrote it with, an estimate for an encoder
   * with tables of its own. 0: not a JPEG, or one without tables before its first scan.
   */
  inputJpegQuality: number
}

export type ReencodeImageErrorName =
  | 'RIMG_ERR_BUFFER_TOO_SMALL'
  | 'RIMG_ERR_NO_MEMORY'
  | 'RIMG_ERR_UNSUPPORTED'
  | 'RIMG_ERR_DECODE'
  | 'RIMG_ERR_LIMIT'
  | 'RIMG_ERR_ENCODE'
  | 'RIMG_ERR_PANIC'

export type ReencodeImageError = {
  name: ReencodeImageErrorName
  message: string
  /** Only with `RIMG_ERR_BUFFER_TOO_SMALL`: what the picture needs at this quality */
  requiredBytes?: number
  /** Only with `RIMG_ERR_BUFFER_TOO_SMALL`: as in `ReencodedImage`, to pick the next quality by */
  inputJpegQuality?: number
}

export interface ProbedImage {
  format: ImageFormat
  /** Width and height as stored, before orientation */
  width: number
  height: number
  hasAlpha: boolean
  /**
   * For a JPEG: the quality, 1 to 100, whose standard quantization tables are nearest the ones
   * in the file — the number a browser or libjpeg wrote it with, an estimate for an encoder
   * with tables of its own. 0: not a JPEG, or one without tables before its first scan.
   */
  inputJpegQuality: number
}

export type ProbeImageError = { name: ReencodeImageErrorName; message: string }

/**
 * Reads the header only: which format the first bytes say and the size as stored. No limits and
 * no format set apply — it answers what is there, so that a caller can refuse in its own words.
 * It proves nothing about the rest of the data.
 */
export function probeImage(input: Uint8Array): Result<ProbedImage, ProbeImageError>

/**
 * Decodes a picture nobody vouches for under hard limits and encodes its pixels again, on a
 * worker thread. Nothing of the input's container survives: no EXIF, ICC profile, comment or
 * text chunk, no bytes behind the end marker. The format is decided on the first bytes. Of an
 * animated picture only the first frame is taken; there is no scaling.
 *
 * A picture that is refused is an expected failure and comes back as `success: false`. Wrong
 * arguments throw. On a target rust-image-ffi has no prebuild for (32 bit) it always throws.
 */
export function reencodeImage(
  input: Uint8Array,
  options: ReencodeImageOptions,
): Promise<Result<ReencodedImage, ReencodeImageError>>

/**
 * napi/appContext.h, napi/passwordHashing.h: libsodium, which comes in through the core.
 */

export interface PasswordHashingOptions {
  /**
   * The admission rule: a job is admitted while what is queued already would be served
   * within this many whole milliseconds. The production value is
   * PASSWORD_HASH_MAX_EXPECTED_WAIT_MS in shared/src/const; a test sets a small one to see
   * refusals without waiting for them.
   */
  maxExpectedWaitMs: number
  /**
   * ⛔ argon2id passes. The production value (DEFAULT_PASSWORD_HASHING in shared's AppContext)
   * is a constant of the derivation, not tuning: every hash in users.password was derived
   * with it, and a hash derived with another value matches no stored password. Lower it for
   * tests only, where no hash is ever compared with a production one; argon2id's minimum is 1.
   */
  opsLimit: number
  /** ⛔ argon2id memory in bytes, the same warning as `opsLimit`; minimum 8192 */
  memLimit: number
  /** Threads that derive password keys. Default: half the logical cores, at least one */
  threadCount?: number
}

export interface NativePasswordContextOptions {
  /** The salt component every derivation starts from; the backend's LOGIN_APP_SECRET */
  appSecret: Uint8Array
  /** 16 bytes, crypto_shorthash_KEYBYTES; the backend's LOGIN_SERVER_KEY */
  serverKey: Uint8Array
  passwordHashing: PasswordHashingOptions
}

export interface PasswordHashingStats {
  threadCount: number
  /** The admission rule, as the context was created with */
  maxExpectedWaitMs: number
  /** Over the last five derivations on this hardware; the first one is run at start */
  averageDurationMs: number
  /** What a job queued now would wait before its own derivation starts, by the admission rule */
  expectedWaitMs: number
  highPriorityQueued: number
  lowPriorityQueued: number
}

export type PasswordHashQueueFullError = { name: 'PASSWORD_HASH_QUEUE_FULL'; message: string }

/**
 * What the process is configured with once, at start, and never changes while it runs: the
 * secrets every password and PIN derivation is keyed with, and the threads that derive
 * password keys. One instance per process, held by the AppContext of `shared`; the secrets
 * are copied in and never leave the native side again.
 *
 * Password keys are derived on the context's own threads, fed from two queues. Admission is
 * by time, not by places: a job is admitted while what is queued already would be served
 * within `maxExpectedWaitMs` -- the queued jobs times the average duration of the last
 * derivations on this hardware, spread over the threads. One over that is refused at once,
 * so the server answers "try again later" rather than piling up logins it cannot serve.
 *
 * The threads prefer the high priority queue, but while both queues wait every third pick
 * goes to the low one, so a run of logins cannot starve the password changes.
 */
export class NativePasswordContext {
  public constructor(options: NativePasswordContextOptions)

  /**
   * The password derivation: sha512(salt + appSecret) as the argon2id salt, argon2id over the
   * password, crypto_shorthash of that keyed with the server key -- a 64 bit value, the shape
   * users.password stores.
   *
   * @param priority - 0 for the high priority queue (the login), 1 for the low one (everything
   *   else); `PasswordHashPriority` in `shared` names them
   * @returns at once whether the job was admitted; its promise resolves with the key, and
   *   rejects only if libsodium could not derive one (out of memory)
   */
  public hashPassword(
    salt: string,
    password: string,
    priority: number,
  ): Result<Promise<bigint>, PasswordHashQueueFullError>

  /**
   * The thank-you-card PIN derivation: keyed BLAKE2b over salt + appSecret + pin, keyed with
   * the server key, cut to 64 bit. Microseconds, so it runs on the calling thread.
   */
  public derivePinKey(salt: string, pin: string): bigint

  public getPasswordHashingStats(): PasswordHashingStats

  /**
   * Finishes the derivations the threads are on, drops the queued ones -- their promises
   * stay pending -- and joins the threads. After it, `hashPassword` throws. Not needed for
   * the process to exit: an idle context does not keep the event loop alive.
   */
  public destroy(): void
}

/**
 * napi/JwtSigner.h, napi/AuthContext.h, src/jwt/JwtHmac.h
 */

/**
 * Clock skew tolerance when verifying `iat` and `exp`: a token is still accepted up to this
 * many seconds after its `exp`, and issued up to this many seconds in the future.
 */
export const JWT_LEEWAY_SECONDS: number

/**
 * The claims of a token as `createJwtToken` takes them, after `jwtPayloadSchema` in
 * shared/src/jwt/jwt.schema.ts.
 */
export type JwtPayload = {
  iss: string
  sub: string
  aud: string
  exp: number
  iat?: number
  jti?: string | null
}

/**
 * Why a token was refused; `message` is for the log.
 */
export type JwtVerifyError = NativeError & {
  name:
    | 'INVALID_SIGNATURE'
    | 'INVALID_JWT_TOKEN'
    | 'EXPIRED_JWT_TOKEN'
    | 'UNEXPECTED_FORMAT'
    | 'FOREIGN_ISSUER_OR_AUDIENCE'
}

/**
 * Creates HMAC signed JWTs with one secret and one signing type, synchronously. The secret is
 * kept only as the keyed HMAC state. Verifying is the `AuthContext`'s, which holds a signer.
 */
export class JwtSigner {
  /**
   * @param secret - the shared secret, read as utf8
   * @param type - `AuthSigningType` of shared, the `alg` name: 'HS256' or 'HS512'
   * @throws TypeError for an empty secret or a type that is no string, Error for a type that is
   *   not implemented
   */
  constructor(secret: string, type: 'HS256' | 'HS512')

  /**
   * @returns the token in compact serialization: `header.payload.signature`
   * @throws TypeError if `sub` is neither a uuid v4 nor 'dlt-connector', `exp` or `iat` no
   *   positive integer, `jti` no uuid v4, `iss` or `aud` empty or longer than 271 bytes (a url of 255 and an appended path)
   */
  createJwtToken(payload: JwtPayload): string
}

/**
 * What a server needs to create and verify its own user tokens of one purpose. Built once at
 * startup, one per purpose, from urls the config has checked; the constructor checks what it
 * keeps.
 *
 * Issuer, audience and lifetime live in the native object and the tolerance is
 * `JWT_LEEWAY_SECONDS`, so a call hands over only the token or the subject. The time comes from
 * the original `Date.now` function: its reference is captured when the addon loads and called
 * on every `createUserToken`, `verifyUserToken` and `renewUserToken`. Bun's `setSystemTime`
 * moves its clock. A later replacement of the global `Date` is ignored, and jest's fake timers
 * do not reach it at all, set before the addon loads or after.
 * Tokens longer than 2048 bytes are refused.
 */
export class AuthContext {
  /**
   * @param options.issuer - public base url of the community server, written as `iss` and
   *   expected on verification; at most 271 bytes (a url of 255 and an appended path)
   * @param options.audience - url of the part of the server that evaluates the token, written
   *   as `aud` and expected on verification. Give every purpose its own, it is what keeps
   *   their tokens apart; at most 271 bytes (a url of 255 and an appended path)
   * @param options.durationSeconds - lifetime of a created token
   * @param options.signer - carries secret and signing type; kept alive by the context
   * @throws TypeError for anything else, and for urls with quotes, backslashes or control
   *   characters
   */
  constructor(options: {
    issuer: string
    audience: string
    durationSeconds: number
    signer: JwtSigner
  })

  readonly issuer: string
  readonly audience: string
  readonly durationSeconds: number
  readonly signer: JwtSigner

  /**
   * A token naming the subject, with `iss` and `aud` of this context, `iat` now and `exp`
   * `durationSeconds` later.
   * @param subject - a gradido id (uuid v4, any case, written lowercase) or 'dlt-connector'
   * @throws TypeError for any other subject
   */
  createUserToken(subject: string): string

  /**
   * Checks segment count, header (byte for byte), signature, payload structure, `iat` and
   * `exp` with `JWT_LEEWAY_SECONDS` of tolerance, and `iss` and `aud` against this context
   * (byte for byte), in this order.
   * @returns the subject: a lowercase gradido id or 'dlt-connector'
   */
  verifyUserToken(token: string): Result<string, JwtVerifyError>

  /**
   * `verifyUserToken`, and for a valid token at once a fresh one for the same subject, as
   * `createUserToken` creates it, in the same call.
   */
  renewUserToken(token: string): Result<{ subject: string; token: string }, JwtVerifyError>
}

/**
 * MySQL/MariaDB over Trilogy and a statically linked LibreSSL, for database's native
 * repositories (src/db, napi/Native*.cpp). Each libuv worker thread holds a connection of its
 * own, opened at its first call and kept; a call on a connection the server closed meanwhile runs
 * once more on a new one.
 *
 * False where the addon is built without Trilogy: on Windows (its socket layer is POSIX only) and
 * on targets the pinned LibreSSL does not build for, such as 32 bit ARM (build.zig,
 * trilogyBuilds). The classes below are not exported there, and the repositories take
 * their TypeScript path.
 */
export const hasNativeMysql: boolean

export class NativeDatabase {
  /**
   * @param options.timeoutMs - how long connecting, and each wait for the server to send or take
   *   bytes, may last before the call rejects with TRILOGY_TIMEOUT; 1 to 600000, default 10000
   */
  constructor(options: {
    host: string
    port: number
    user: string
    password: string
    database: string
    timeoutMs?: number
  })
  /** Asks the server, through a worker thread's connection: a check that the driver reaches it. */
  serverVersion(): Promise<string>
  /**
   * Every later call rejects. The worker threads' connections go at their next call for another
   * database, or when the server drops them after wait_timeout.
   */
  close(): void
}

/** The reads of database's NativeUserRepository; see UserRepository for what they answer. */
export class NativeUserQueries {
  constructor(db: NativeDatabase)
  /**
   * balance in gdd units (GradidoUnit's bigint), rounded to the cent; linkCount: the open links
   * held back; linkHold: what they hold back, decayed to timeMs, not rounded; linkAmount: their
   * amounts; lastTransaction: whether the member has a booking up to timeMs
   */
  balanceAt(
    userId: number,
    timeMs: number,
  ): Promise<{
    balance: bigint
    linkCount: number
    linkHold: bigint
    linkAmount: bigint
    lastTransaction: boolean
  }>
  /** null where no member of this community has the gradido id */
  /** @param gradidoId - the 16 bytes of the uuid */
  authUserByGradidoId(gradidoId: Uint8Array): Promise<{
    id: number
    role: string | null
    supportDuty: boolean
    creationAllowed: boolean
    emailChecked: boolean
    createdAt: Date
  } | null>
  /**
   * The home member with the gradido id, not deleted: every column of the users row, with
   * `emailContact` (the address in force) and `role` (null without one), keyed and typed as
   * database's drizzle schema reads them, except the uuid columns: their 16 bytes as Buffer.
   * Null for anybody else.
   */
  fullUserByGradidoId(gradidoId: Uint8Array): Promise<Record<string, unknown> | null>
  /** how many accounts this community has: its own, with `withDeleted` the deleted ones too */
  countUsers(withDeleted: boolean): Promise<number>
}

/**
 * A row of the booking list, keyed as TransactionRepository's select reads it, except the amounts
 * (GradidoUnit's bigint) and the uuids (their 16 bytes as Buffer).
 */
export type NativeTransactionRow = {
  amount: bigint
  balance: bigint
  previousBalance: bigint | null
  decay: { decay: bigint; start: Date | null; end: Date; duration: number | null }
  [column: string]: unknown
}

/** The reads of database's NativeTransactionRepository; see TransactionRepository for what they answer. */
export class NativeTransactionQueries {
  constructor(db: NativeDatabase)
  /** The member's bookings from `offset` on, at most `limit`, the newest first */
  transactionsForViewDesc(
    userId: number,
    limit: number,
    offset: number,
  ): Promise<NativeTransactionRow[]>
  /** transactionsForViewDesc, only the transfers with the member of the two uuids (16 bytes each) */
  transactionsForViewDescFiltered(
    userId: number,
    limit: number,
    offset: number,
    counterpartyGradidoId: Uint8Array,
    counterpartyCommunityUuid: Uint8Array,
  ): Promise<NativeTransactionRow[]>
}

/** A row of CommunityRepository's reachableForeignCommunities, the uuid as its 16 bytes. */
export type NativeCommunityRow = {
  id: number
  foreign: boolean
  name: string | null
  description: string | null
  url: string
  creationDate: Date | null
  communityUuid: Buffer
  authenticatedAt: Date | null
  hieroTopicId: string | null
  verifiedAt: Date | null
}

/** The reads of database's NativeCommunityRepository. */
export class NativeCommunityQueries {
  /**
   * @param authenticationTimeoutMs - how long a community counts as reachable after it last
   *   answered; written into the prepared statement
   */
  constructor(db: NativeDatabase, authenticationTimeoutMs: number)
  /**
   * The foreign communities through the handshake that answered their community infos correctly
   * within authenticationTimeoutMs, by name
   */
  reachableForeign(): Promise<NativeCommunityRow[]>
}

/** The reads of database's NativeContributionRepository. */
export class NativeContributionQueries {
  constructor(db: NativeDatabase)
  /**
   * What the member can still create in each of three months: max less their contributions of
   * that month, in gdd units. Three amounts, oldest month first.
   * Denied and deleted contributions do not count, pending ones only with includePending.
   * @param startMs - the first day of the oldest month, as Date.prototype.getTime() answers it
   */
  openCreationSums(
    userId: number,
    startMs: number,
    max: bigint,
    includePending: boolean,
  ): Promise<[bigint, bigint, bigint]>
}

/** The reads of database's NativeCreationGroupsRepository. */
export class NativeCreationGroupsQueries {
  constructor(db: NativeDatabase)
  /**
   * the group of the member's newest contribution that made a statement about its group, null for
   * "no group", undefined where no contribution made one
   */
  newestCreationGroupIdForUser(userId: number): Promise<number | null | undefined>
}

/** The reads of database's NativeProjectBrandingRepository. */
export class NativeProjectBrandingQueries {
  constructor(db: NativeDatabase)
  /** the project's logo url, null where it has none, undefined for an alias no project has */
  logoUrl(alias: string): Promise<string | null | undefined>
}
