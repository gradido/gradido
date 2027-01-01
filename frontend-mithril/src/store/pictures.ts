// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { MEMBER_AVATARS_MAX_REFS, type Result } from 'shared/browser'
import * as v from 'valibot'
import { Resource } from '@/data/Resource'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import {
  keptPictures,
  memberAvatars,
  thankYouGreetingPicture,
  transactionPicture,
} from '@/graphql/pictures'
import { pictureAnswer } from '@/schema/Answer'
import { keptPicturesSchema, memberAvatarsSchema } from '@/schema/Picture'
import { DeviceStoreBasicType } from './DeviceStore'
import { MemberStore } from './MemberStore'

/** Somebody a list names, with the date of the picture they show; none: they show none. */
export type Pictured = {
  gradidoID: string
  communityUuid: string | null
  avatarUpdatedAt: Date | null
}

// how many faces this device keeps: the oldest go first
const MAX_FACES = 200

const facesSchema = v.fallback(
  v.record(v.string(), v.object({ source: v.string(), updatedAt: v.number() })),
  {},
)

// one key to a person, whether a list names their community or leaves the member's own out
function keyOf({ gradidoID, communityUuid }: { gradidoID: string; communityUuid: string | null }) {
  return `${communityUuid ?? session.state.member?.communityUuid}/${gradidoID}`.toLowerCase()
}

/**
 * The faces of other members, kept on this device until the sign-out. A face counts while its
 * date is the one the list brings: a picture changed or withdrawn is noticed with the next list.
 */
class MemberFaces {
  readonly #store = new MemberStore('gradido-avatars', facesSchema, DeviceStoreBasicType.Object, {
    removeOnLogout: true,
  })
  // read from the device once: up to 200 pictures are not to be parsed at every draw
  #held?: Map<string, { source: string; updatedAt: number }>
  // each date of a face is asked for once a page, also where the answer failed: a draw a second
  // (the session's countdown) is not to ask a struggling server a second
  readonly #asked = new Map<string, number>()
  // the faces one draw misses, asked for in one go once it is done
  #wanted: Pictured[] = []

  #heldFaces() {
    this.#held ??= new Map(Object.entries(this.#store.forSignedInMember().state))
    return this.#held
  }

  #save() {
    this.#store.forSignedInMember().set(Object.fromEntries(this.#heldFaces()))
  }

  /** The face of `pictured` as an image source, where it is here; else it is asked for. */
  source(pictured: Pictured): string | undefined {
    const held = this.#heldFaces()
    const key = keyOf(pictured)
    const face = held.get(key)
    const updatedAt = pictured.avatarUpdatedAt?.getTime()
    if (updatedAt === undefined) {
      // withdrawn: it leaves the device as well
      if (face && held.delete(key)) {
        this.#save()
      }
      return undefined
    }
    if (face?.updatedAt === updatedAt) {
      return face.source
    }
    if (this.#asked.get(key) !== updatedAt) {
      this.#asked.set(key, updatedAt)
      if (this.#wanted.length === 0) {
        queueMicrotask(() => this.#ask())
      }
      this.#wanted.push(pictured)
    }
    return undefined
  }

  async #ask() {
    const byCommunity = new Map<string | null, Pictured[]>()
    for (const pictured of this.#wanted) {
      const group = byCommunity.get(pictured.communityUuid)
      if (group) {
        group.push(pictured)
      } else {
        byCommunity.set(pictured.communityUuid, [pictured])
      }
    }
    this.#wanted = []
    // a question to a community: the server waits for another community's answer, and this
    // one's faces are not to wait with it; in blocks of what the server takes at once
    const questions = [...byCommunity].flatMap(([communityUuid, wanted]) =>
      Array.from({ length: Math.ceil(wanted.length / MEMBER_AVATARS_MAX_REFS) }, (_, index) => {
        const refs = wanted
          .slice(index * MEMBER_AVATARS_MAX_REFS, (index + 1) * MEMBER_AVATARS_MAX_REFS)
          .map(({ gradidoID }) => ({ gradidoID, communityUuid }))
        // in the background: faces are not the member's doing, and keep no session alive
        return request(memberAvatars, { refs }, memberAvatarsSchema, { background: true }).then(
          (answer) => ({ communityUuid, answer }),
        )
      }),
    )
    const held = this.#heldFaces()
    for (const { communityUuid, answer } of await Promise.all(questions)) {
      // a failure leaves the letters: nobody misses their page over a face
      for (const { gradidoID, avatar, avatarUpdatedAt } of answer.success
        ? answer.value.memberAvatars
        : []) {
        const key = keyOf({ gradidoID, communityUuid })
        // to the end: the newest
        held.delete(key)
        held.set(key, { source: avatar, updatedAt: avatarUpdatedAt.getTime() })
      }
    }
    for (const key of [...held.keys()].slice(0, Math.max(0, held.size - MAX_FACES))) {
      held.delete(key)
    }
    this.#save()
    m.redraw()
  }
}

const memberFaces = new MemberFaces()

// The pictures the member keeps of other people: they are changed here only (with the contacts),
// so asked for once a page.
const keptFaces = new Resource(
  async (): Promise<Result<Map<string, string>>> => {
    const answer = await request(keptPictures, {}, keptPicturesSchema)
    return answer.success
      ? {
          success: true,
          value: new Map(answer.value.keptPictures.map((kept) => [keyOf(kept), kept.picture])),
        }
      : answer
  },
  { maxAge: Infinity },
)

/**
 * The face to show of `pictured`: the picture the member keeps of them before their own, `kept`
 * then. Letters until the first answer about the member's pictures: theirs are not to show first.
 */
export function faceOf(pictured: Pictured): { source?: string; kept: boolean } {
  // after a failure again, as soon as its wait (`getMinAgeMs`) is over
  keptFaces.ensureLoaded(undefined, keptFaces.hasErrors() ? 0 : undefined)
  const own = memberFaces.source(pictured)
  const kept = keptFaces.value?.get(keyOf(pictured))
  if (kept) {
    return { source: kept, kept: true }
  }
  return { source: keptFaces.wasAnswered() ? own : undefined, kept: false }
}

// a photo never changes: asked for once a page, shared by all that show it
const photos = new Map<string, Resource<string | null, undefined>>()

function photoOf(key: string, ask: () => Promise<Result<string | null>>) {
  let photo = photos.get(key)
  if (!photo) {
    photo = new Resource(ask, { maxAge: Infinity })
    photos.set(key, photo)
  }
  return photo
}

/** The small photo of a greeting of the member's own, by the id of its link; null: there is none. */
export function greetingPhoto(linkId: number) {
  return photoOf(`link/${linkId}`, () =>
    request(thankYouGreetingPicture, { linkId }, pictureAnswer('thankYouGreetingPicture')),
  )
}

/** The photo sent with a transfer, by the id of the member's own row of it; null: there is none. */
export function transferPhoto(transactionId: number) {
  return photoOf(`transaction/${transactionId}`, () =>
    request(transactionPicture, { transactionId }, pictureAnswer('transactionPicture')),
  )
}
