import { communityDescriptionSchema, communityNameSchema } from 'config-schema'
import * as v from 'valibot'
import { privateJwtKeySchema, publicJwtKeySchema } from '../jwt/jwt.schema'
import { dateSchema, dateStringSchema, locationPointSchema, urlSchema } from './base.schema'
import { signatureNonceSchema } from './federation.schema'
import {
  ed25519PrivateKeySchema,
  ed25519PublicKeySchema,
  publicKeyHexStringSchema,
  x25519PrivateKeySchema,
  x25519PublicKeySchema,
} from './node.schema'
import { hieroIdSchema } from './typeGuard.schema'
import { uuidv4BinarySchema } from './uuid.schema'

export const homeCommunityInsertSchema = v.object({
  foreign: v.optional(v.literal(false), false),
  publicKey: ed25519PublicKeySchema,
  privateKey: ed25519PrivateKeySchema,
  communityUuid: uuidv4BinarySchema,
  url: urlSchema,
  name: communityNameSchema,
  description: v.pipe(v.string(), v.minLength(10), v.maxLength(255)),
  creationDate: v.date(),
  publicJwtKey: publicJwtKeySchema,
  privateJwtKey: privateJwtKeySchema,
  publicEncryptionKey: x25519PublicKeySchema,
  privateEncryptionKey: x25519PrivateKeySchema,
})

export type HomeCommunityInsertInput = v.InferInput<typeof homeCommunityInsertSchema>

/**
 * What may change on the existing home community, each field optional. Its keys, its uuid and
 * its creation date are not in here: they are set once, on insert, and every process holds the
 * keys from its start on. A field that is not in here is dropped by the parse.
 */
export const homeCommunityUpdateSchema = v.partial(
  v.object({
    url: homeCommunityInsertSchema.entries.url,
    name: homeCommunityInsertSchema.entries.name,
    description: homeCommunityInsertSchema.entries.description,
    gmsApiKey: v.nullable(v.string()),
    // a point without coordinates is how Location2Point writes "no position"
    location: v.nullable(
      v.object({
        type: locationPointSchema.entries.type,
        coordinates: v.union([
          locationPointSchema.entries.coordinates,
          v.pipe(v.array(v.number()), v.length(0)),
        ]),
      }),
    ),
    hieroTopicId: v.nullable(hieroIdSchema),
    matchingKeyingActive: v.boolean(),
    supportTicketsActive: v.boolean(),
  }),
)

export type HomeCommunityUpdateInput = v.InferInput<typeof homeCommunityUpdateSchema>

export const communityIdentifierSchema = v.union([
  uuidv4BinarySchema,
  urlSchema,
  ed25519PublicKeySchema,
  communityNameSchema,
])

export type CommunityIdentifier = v.InferOutput<typeof communityIdentifierSchema>

export const foreignCommunityInsertSchema = v.object({
  foreign: v.optional(v.literal(true), true),
  url: urlSchema,
  publicKey: ed25519PublicKeySchema,
  communityUuid: uuidv4BinarySchema,
  authenticatedAt: dateSchema,
  verifiedAt: dateSchema,
  name: communityNameSchema,
  description: communityDescriptionSchema,
  publicJwtKey: publicJwtKeySchema,
  publicEncryptionKey: x25519PublicKeySchema,
  hieroTopicId: v.nullable(hieroIdSchema),
  creationDate: dateSchema,
  updatedAt: dateSchema,
})

export type ForeignCommunityInsertInput = v.InferInput<typeof foreignCommunityInsertSchema>
export type ForeignCommunityInsert = v.InferOutput<typeof foreignCommunityInsertSchema>

// TODO: check if we can make only one schema instead two: communityInfoWireSchema + foreignCommunityInfoSchema

export const communityInfoWireSchema = v.object({
  communityUuid: uuidv4BinarySchema,
  name: communityNameSchema,
  description: communityDescriptionSchema,
  creationDate: dateStringSchema,
  publicKey: publicKeyHexStringSchema,
  publicJwtKey: publicJwtKeySchema,
  publicEncryptionKey: publicKeyHexStringSchema,
  hieroTopicId: v.nullable(hieroIdSchema),
  exchangeId: signatureNonceSchema,
})

export const foreignCommunityInfoSchema = v.object({
  communityUuid: uuidv4BinarySchema,
  name: communityNameSchema,
  description: communityDescriptionSchema,
  creationDate: dateSchema,
  publicKey: ed25519PublicKeySchema,
  publicJwtKey: publicJwtKeySchema,
  publicEncryptionKey: x25519PublicKeySchema,
  hieroTopicId: v.nullable(hieroIdSchema),
})

export type ForeignCommunityInfo = v.InferOutput<typeof foreignCommunityInfoSchema>

export const foreignCommunityUpdatesSchema = v.object({
  name: foreignCommunityInfoSchema.entries.name,
  description: foreignCommunityInfoSchema.entries.description,
  hieroTopicId: foreignCommunityInfoSchema.entries.hieroTopicId,
  updatedAt: dateSchema,
})

export type ForeignCommunityUpdatesInput = v.InferInput<typeof foreignCommunityUpdatesSchema>
