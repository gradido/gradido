import * as v from 'valibot'
import { ownPathSchema } from '@/schema/Path'

/** What `TabStore.set` did. */
export enum TabStoreResult {
  succeed,
  // the schema refused the value: nothing changed
  invalid,
  // the storage is not to be had, full or locked: the value holds for this page only
  storeError,
}

/**
 * A value of this tab that outlives a reload (sessionStorage), null where none is kept. Unlike
 * `DeviceStore` it has no default, and no other tab changes it: read once, as the store is made,
 * it stays what `set` makes it -- one store per key. A value the schema refuses is not kept, and
 * one read that it refuses counts as none.
 */
export class TabStore<const TSchema extends v.GenericSchema> {
  state: v.InferOutput<TSchema> | null = null

  constructor(
    public readonly key: string,
    public readonly schema: TSchema,
  ) {
    try {
      const item = sessionStorage.getItem(key)
      if (item !== null) {
        this.state = v.parse(schema, JSON.parse(item))
      }
    } catch {
      // no storage to be had, or what it holds is none of this schema: nothing kept
    }
  }

  /** Keeps `value`, or forgets it (null). */
  set(value: v.InferInput<TSchema> | null): TabStoreResult {
    try {
      // null only: 0 and '' are values
      if (value === null) {
        this.state = null
        sessionStorage.removeItem(this.key)
      } else {
        const parsedValue = v.safeParse(this.schema, value)
        if (!parsedValue.success) {
          return TabStoreResult.invalid
        }
        this.state = parsedValue.output
        sessionStorage.setItem(this.key, JSON.stringify(this.state))
      }
      return TabStoreResult.succeed
    } catch {
      return TabStoreResult.storeError
    }
  }
}

/**
 * The page for members this tab asked for without a session, with query and hash: where the next
 * sign-in in this tab goes on to. The tab's own: a sign-in in another tab goes to the overview.
 */
export const redirectPath = new TabStore('gradido-redirect-path', ownPathSchema)

/** Whether the scanner was open in this tab before. */
export const scannerOpened = new TabStore('gradido-scanner-opened', v.boolean())
