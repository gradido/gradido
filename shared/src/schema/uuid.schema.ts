import * as v from 'valibot'
import { Uuid } from '../data/Uuid'
import { uuidv4Schema } from './base.schema'

// not in base.schema: Uuid holds a Buffer, and base.schema goes to the browser (shared/browser)

// A Uuid as it is is taken too: the wire schemas of core parse this server's own data on its way
// out (`v.parse(wireSchema, data)`, Elysia's response check), and JSON.stringify writes it as text.

// v.custom, not v.instance: the constructor of Uuid is private
const uuidInstanceSchema = v.custom<Uuid>((value) => value instanceof Uuid, 'Invalid uuid')

/** A uuid in the 8-4-4-4-12 form, any case and version, or a Uuid, as Uuid. */
export const uuidBinarySchema = v.union([
  uuidInstanceSchema,
  v.pipe(
    v.string(),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      const uuid = Uuid.fromString(dataset.value)
      if (!uuid) {
        addIssue({ message: 'Invalid uuid' })
        return NEVER
      }
      return uuid
    }),
  ),
])

export type UuidBinaryInput = v.InferInput<typeof uuidBinarySchema>

/** A uuid version 4, as uuidv4Schema checks it, or a Uuid of version 4, as Uuid. */
export const uuidv4BinarySchema = v.union([
  v.pipe(
    uuidInstanceSchema,
    v.check((uuid) => uuid.isV4(), 'Invalid uuid'),
  ),
  v.pipe(uuidv4Schema, v.transform(Uuid.parse)),
])
