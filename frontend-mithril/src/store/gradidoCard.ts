// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { DeviceStoreBasicType } from './DeviceStore'
import { MemberStore } from './MemberStore'

// What a member prints on their Gradido card, in the old wallet's keys and form. On the device,
// not on the server: typed for a print run, it is no entry of a profile.

/** The contact lines, as typed. */
export const cardContact = new MemberStore(
  'gradido-card-contact',
  v.fallback(v.string(), ''),
  DeviceStoreBasicType.String,
)

// off only where the member chose so
const tickSchema = v.fallback(v.picklist(['0', '1']), '1')

/** Whether the word "Kontakt" stands above the lines. */
export const cardContactHeading = new MemberStore(
  'gradido-card-contact-heading',
  tickSchema,
  DeviceStoreBasicType.String,
)

/** Whether the card carries the member's real name; else their user name stands in its place. */
export const cardRealName = new MemberStore(
  'gradido-card-real-name',
  tickSchema,
  DeviceStoreBasicType.String,
)
