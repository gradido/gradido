// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

/** How many members a text finds under each tab of the member search. */
export const searchUsersCountsSchema = v.object({
  searchUsersCounts: v.object({
    all: v.number(),
    activated: v.number(),
    unconfirmed: v.number(),
    deleted: v.number(),
    foreign: v.number(),
  }),
})

export type SearchUsersCounts = v.InferOutput<typeof searchUsersCountsSchema>['searchUsersCounts']
