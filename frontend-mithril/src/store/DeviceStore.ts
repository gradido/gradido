import m from 'mithril'
import * as v from 'valibot'

const deviceStores = new Map<string, DeviceStore<v.GenericSchema>>()

window.addEventListener('storage', ({ key, storageArea }) => {
  if (storageArea !== localStorage) {
    return
  }
  if (key) {
    deviceStores.get(key)?.notify()
  } else {
    // localStorage.clear was called in another tab
    deviceStores.forEach((deviceStore) => deviceStore.notify())
  }
  // a change from another tab happens outside of Mithril
  m.redraw()
})

export enum DeviceStoreBasicType {
  Object,
  String,
  Number,
}

// Store in the name because device has so many meanings
// TSchema is expected to work with undefined as input to return the default values or null like authTokenSchema
/**
 * A value of this device in localStorage, read anew at every access: what another tab wrote is
 * there at once, nothing is held in memory. One store to a key hears the other tabs: a second one
 * made for the same key takes the first one's place.
 */
export class DeviceStore<const TSchema extends v.GenericSchema> {
  readonly #listeners = new Set<() => void>()

  constructor(
    public readonly key: string,
    public readonly schema: TSchema,
    public readonly type: DeviceStoreBasicType,
  ) {
    // read once: a schema without a fallback for nothing stored is an error, to be seen at once
    this.state
    deviceStores.set(this.key, this)
  }

  get state(): v.InferOutput<TSchema> {
    return this.itemToState(localStorage.getItem(this.key))
  }

  itemToState(item?: string | null): v.InferOutput<TSchema> {
    let typedItem: string | null | undefined | number = item
    if (item) {
      if (this.type === DeviceStoreBasicType.Object) {
        try {
          typedItem = JSON.parse(item)
        } catch {
          // no JSON: as if nothing were stored
        }
      } else if (this.type === DeviceStoreBasicType.Number) {
        typedItem = Number(item)
      }
    }
    return v.parse(this.schema, typedItem)
  }

  stateToItem(state: v.InferOutput<TSchema>): string {
    if (typeof state === 'string') {
      return state
    } else if (this.type === DeviceStoreBasicType.Object) {
      return JSON.stringify(state)
    } else if (this.type === DeviceStoreBasicType.Number) {
      if (typeof state !== 'number') {
        throw new Error('Type Mismatch between schema and type')
      }
      return state.toString()
    } else {
      throw new Error('unhandled case')
    }
  }

  /**
   * set new value or remove old value, so the default is read, if value was empty
   * @param value - undefined for removing, else new value, expected to be valid according to TSchema
   */
  set(value: v.InferOutput<TSchema> | undefined) {
    if (value == null) {
      localStorage.removeItem(this.key)
      return
    }
    const item = this.stateToItem(value)
    try {
      localStorage.setItem(this.key, item)
    } catch {
      // origin over its quota (shared with the admin interface): the value is lost, what was kept
      // before is read on, or the fallback where nothing was
      // TODO: send info to backend, which send e-mail to code maintainer/support
    }
  }

  /**
   * Calls `listener` where another tab changed the entry, or cleared localStorage: `state` reads
   * the new value then. Not for a change of this tab.
   */
  subscribe(listener: () => void) {
    this.#listeners.add(listener)
    // Every subscriber listens for the life of the tab. Return this, the way to stop listening,
    // once the first one needs it (a component in `onremove`):
    // return () => {
    //   this.#listeners.delete(listener)
    // }
  }

  notify() {
    this.#listeners.forEach((listener) => listener())
  }
}
