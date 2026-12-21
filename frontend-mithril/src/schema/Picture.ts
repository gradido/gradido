// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { dateSchema } from './Contribution'

/** A picture as the server keeps it, JPEG in base64, as an image source. */
export const jpegSourceSchema = v.pipe(
  v.string(),
  v.transform((base64) => `data:image/jpeg;base64,${base64}`),
)

export const memberAvatarsSchema = v.object({
  memberAvatars: v.array(
    v.object({ gradidoID: v.string(), avatar: jpegSourceSchema, avatarUpdatedAt: dateSchema }),
  ),
})

export const keptPicturesSchema = v.object({
  keptPictures: v.array(
    v.object({
      gradidoID: v.string(),
      communityUuid: v.nullable(v.string()),
      picture: jpegSourceSchema,
    }),
  ),
})

export const memberAvatarFullSchema = v.object({
  memberAvatarFull: v.nullable(jpegSourceSchema),
})

export const keptPictureFullSchema = v.object({ keptPictureFull: v.nullable(jpegSourceSchema) })
