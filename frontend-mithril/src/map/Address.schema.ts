// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

export type Position = { lat: number; lng: number }

const gmsAddressSchema = v.object({
  name: v.nullish(v.string()),
  number: v.nullish(v.string()),
  postcode: v.nullish(v.string()),
  city: v.nullish(v.string()),
  lat: v.nullish(v.number()),
  lon: v.nullish(v.number()),
})

/** An address the search found: where it is, and the words it goes by. */
export type Address = Position & { label: string }

/** Street and number, then postcode and town. A town comes as `name` and `city`: named once. */
function labelOf({ name, number, postcode, city }: v.InferOutput<typeof gmsAddressSchema>) {
  const street = name === city && !number ? [] : [name, number]
  return [street, [postcode, city]]
    .map((parts) => parts.filter(Boolean).join(' '))
    .filter(Boolean)
    .join(', ')
}

/** What the address search of the GMS answers: the addresses that have a position. */
export const addressesSchema = v.pipe(
  v.array(gmsAddressSchema),
  v.transform((found) =>
    found.flatMap((address): Address[] =>
      address.lat == null || address.lon == null
        ? []
        : [{ lat: address.lat, lng: address.lon, label: labelOf(address) }],
    ),
  ),
)
