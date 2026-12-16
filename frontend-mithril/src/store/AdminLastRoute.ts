// The way back to the admin interface, for a moderator the admin sent here: its pin, bubble or
// arrow behind a member's name open the wallet and name the page of the admin interface they
// were pressed on (`?admin=/creation-confirm`). Kept for this tab and this member: another
// member signed in later in the same tab is offered no way into an admin interface that was
// never theirs.

import { uuidv4StringSchema } from 'shared/browser'
import * as v from 'valibot'
import { OwnPathInput, ownPathSchema } from '@/schema/Path'
import { TabStore, TabStoreResult } from '@/store/TabStore'
import { session } from '../data/Session'

export const adminLastRouteSchema = v.object({ back: ownPathSchema, gradidoID: uuidv4StringSchema })
export type AdminLastRouteStateInput = v.InferInput<typeof adminLastRouteSchema>

/** The admin's page this tab came with, for the member signed in when it came. */
export class AdminLastRoute extends TabStore<typeof adminLastRouteSchema> {
  constructor() {
    super('gradido-admin-way-back', adminLastRouteSchema)
  }
  /**
   * Keeps `back` for the member signed in; false where nobody is, or it is no page of the admin
   * interface (from a link: anybody's, so that is no mistake).
   */
  remember(back: OwnPathInput | null): boolean {
    const gradidoID = session.state.member?.gradidoID
    if (!back || !gradidoID) {
      return false
    }
    return this.set({ back, gradidoID }) === TabStoreResult.succeed
  }
  /** The admin's page, where the member signed in is the one it was kept for. */
  get() {
    const gradidoId = session.state.member?.gradidoID
    if (!this.state || !gradidoId || this.state.gradidoID !== gradidoId) {
      return null
    }
    return this.state.back
  }
}

export const adminLastRoute = new AdminLastRoute()
