import {
  ALIAS_MAX_CHARS,
  ALIAS_MIN_CHARS,
  AMOUNT_MIN,
  aliasSchemaWithMessages,
  amountSchemaWithMessages,
  emailSchemaWithMessages,
  FILE_LINK,
  FILE_LINK_MAX_CHARS,
  FIRST_NAME_MIN_CHARS,
  firstNameSchemaWithMessages,
  LAST_NAME_MIN_CHARS,
  lastNameSchemaWithMessages,
  MEMO_MAX_CHARS,
  MEMO_MIN_CHARS,
  MESSAGE_MAX_CHARS,
  MESSAGE_MIN_CHARS,
  memoSchemaWithMessages,
  messageSchemaWithMessages,
  NAME_MAX_CHARS,
  passwordSchemaWithMessages,
  SUBJECT_MAX_CHARS,
  SUBJECT_MIN_CHARS,
  SUPPORT_TICKET_TEXT_MIN_CHARS,
  subjectSchemaWithMessages,
  supportTicketTextSchemaWithMessages,
} from 'shared/browser'
import * as v from 'valibot'
import { d, locale, t } from '@/i18n'

// The rules of the wallet's form fields, for the schema of a form (`components/ui/form/Form.ts`). A
// rule's sentence is a function: it is said in the language shown when the value is checked. The
// schemas built on the rules of shared (`…SchemaWithMessages`) take their sentences as text: they
// are built anew where they are used, with every draw, never kept.

// The sentences of an amount and of a number of hours, which follow the same rule.
const AMOUNT_TEXTS = {
  amount: {
    required: () => t('form.validation.requiredField', { fieldName: t('form.amount') }),
    noNumber: (max: number) => t('form.validation.amount.typeError', { min: AMOUNT_MIN, max }),
    tooSmall: () => t('form.validation.amount.min', { min: AMOUNT_MIN }),
    tooLarge: (max: number) => t('form.validation.amount.max', { max }),
    decimals: () => t('form.validation.amount.decimal-places'),
  },
  hours: {
    required: () => t('form.validation.requiredField', { fieldName: t('form.hours') }),
    noNumber: (max: number) => t('form.validation.hours.typeError', { min: AMOUNT_MIN, max }),
    tooSmall: () => t('form.validation.hours.min', { min: AMOUNT_MIN }),
    tooLarge: (max: number) => t('form.validation.hours.max', { max }),
    decimals: () => t('form.validation.hours.decimal-places'),
  },
}

/**
 * An amount as it is typed in the language shown, given out as a number: shared's
 * `amountSchemaWithMessages`, with the sentences of an amount or of a number of hours.
 */
export function amountSchema(max: number, of: keyof typeof AMOUNT_TEXTS = 'amount') {
  const texts = AMOUNT_TEXTS[of]
  return amountSchemaWithMessages(max, locale, {
    required: texts.required(),
    // without a bound the sentence of a number between two would end in "Infinity"
    noNumber: Number.isFinite(max) ? texts.noNumber(max) : texts.tooSmall(),
    tooSmall: texts.tooSmall(),
    tooLarge: texts.tooLarge(max),
    decimals: texts.decimals(),
  })
}

// a memo, a message and a support request share their sentences: those texts say "message"
function textMessages(min: number, max: number) {
  return {
    required: t('form.validation.memo.required'),
    tooShort: t('form.validation.memo.min', { min }),
    tooLong: t('form.validation.memo.max', { max }),
  }
}

/** What a transaction is for: shared's `memoSchemaWithMessages`. */
export function memoSchema() {
  return memoSchemaWithMessages(textMessages(MEMO_MIN_CHARS, MEMO_MAX_CHARS))
}

/** What a contribution is for: a memo, its sentences saying "description of the activity". */
export function contributionMemoSchema() {
  return memoSchemaWithMessages({
    required: t('form.validation.contributionMemo.required'),
    tooShort: t('form.validation.contributionMemo.min', { min: MEMO_MIN_CHARS }),
    tooLong: t('form.validation.contributionMemo.max', { max: MEMO_MAX_CHARS }),
  })
}

/** A link to a file, which may be left out, without the space around it. */
export function fileLinkSchema() {
  return v.pipe(
    v.string(),
    v.trim(),
    v.check(
      (link) => link === '' || FILE_LINK.test(link),
      () => t('form.validation.fileLink'),
    ),
    v.maxLength(FILE_LINK_MAX_CHARS, () =>
      t('form.validation.memo.max', { max: FILE_LINK_MAX_CHARS }),
    ),
  )
}

/** A day as a date input holds it, at its local midnight: `new Date(day)` is UTC's. */
function localDay(day: string) {
  return new Date(`${day}T00:00`)
}

/** The day of a contribution as a date input holds it (`2026-11-20`), from `min` to `max`. */
export function contributionDateSchema(min: string, max: string) {
  return v.pipe(
    v.string(),
    v.nonEmpty(() => t('form.validation.contributionDate.required')),
    // ISO days compare as text
    v.check(
      (day) => day >= min,
      () => t('form.validation.contributionDate.min', { min: d(localDay(min), 'short') }),
    ),
    v.check(
      (day) => day <= max,
      () => t('form.validation.contributionDate.max', { max: d(localDay(max), 'short') }),
    ),
  )
}

/** A message to a contribution or in a conversation: shared's `messageSchemaWithMessages`. */
export function messageSchema() {
  return messageSchemaWithMessages(textMessages(MESSAGE_MIN_CHARS, MESSAGE_MAX_CHARS))
}

/** The words of a support request: shared's `supportTicketTextSchemaWithMessages`. */
export function supportTicketTextSchema() {
  return supportTicketTextSchemaWithMessages(
    textMessages(SUPPORT_TICKET_TEXT_MIN_CHARS, MESSAGE_MAX_CHARS),
  )
}

/** The subject of a transaction's mail: shared's `subjectSchemaWithMessages`. */
export function subjectSchema() {
  return subjectSchemaWithMessages({
    required: t('form.validation.subject.required'),
    tooShort: t('form.validation.subject.min', { min: SUBJECT_MIN_CHARS }),
    tooLong: t('form.validation.subject.max', { max: SUBJECT_MAX_CHARS }),
  })
}

/** An e-mail address, given out trimmed and in lower case; its sentences name the field. */
export function emailFieldSchema() {
  const fieldName = t('form.email')
  return emailSchemaWithMessages({
    required: t('form.validation.requiredField', { fieldName }),
    invalid: t('form.validation.email', { fieldName }),
  })
}

/** A field that must not stay empty, and takes whatever is typed: the password of a sign-in. */
export function requiredFieldSchema(fieldName: string) {
  return v.pipe(
    v.string(),
    v.nonEmpty(() => t('form.validation.requiredField', { fieldName })),
  )
}

/** A first name, as shared's `firstNameSchema`; its sentences name the field. */
export function firstNameFieldSchema() {
  const fieldName = t('form.firstname')
  return firstNameSchemaWithMessages({
    required: t('form.validation.requiredField', { fieldName }),
    tooShort: t('form.validation.minLength', { fieldName, min: FIRST_NAME_MIN_CHARS }),
    tooLong: t('form.validation.maxLength', { fieldName, max: NAME_MAX_CHARS }),
  })
}

/** A last name, as shared's `lastNameSchema`; its sentences name the field. */
export function lastNameFieldSchema() {
  const fieldName = t('form.lastname')
  return lastNameSchemaWithMessages({
    required: t('form.validation.requiredField', { fieldName }),
    tooShort: t('form.validation.minLength', { fieldName, min: LAST_NAME_MIN_CHARS }),
    tooLong: t('form.validation.maxLength', { fieldName, max: NAME_MAX_CHARS }),
  })
}

/** A user name, as shared's `aliasSchema`. Whether it is free the server says (`AliasField`). */
export function aliasFieldSchema() {
  const fieldName = t('form.username')
  return aliasSchemaWithMessages({
    tooShort: t('form.validation.minLength', { fieldName, min: ALIAS_MIN_CHARS }),
    tooLong: t('form.validation.maxLength', { fieldName, max: ALIAS_MAX_CHARS }),
    characters: t('form.validation.username-allowed-chars'),
    hyphens: t('form.validation.username-hyphens'),
    // a word the wallet keeps for itself: to the member it is taken
    notAllowed: t('form.validation.username-unique'),
  })
}

/**
 * A password an account is given, as shared's `passwordSchema`: every rule it breaks has a
 * sentence of its own, and the field lists them all.
 */
export function newPasswordSchema() {
  return passwordSchemaWithMessages({
    lowercase: t('site.signup.lowercase'),
    uppercase: t('site.signup.uppercase'),
    digit: t('site.signup.one_number'),
    minimum: t('site.signup.minimum'),
    specialCharacter: t('site.signup.special-char'),
    noWhitespace: t('site.signup.no-whitespace'),
  })
}

/** The fields an account is opened with; the password only where the guest chooses it at once. */
export function accountFieldsSchema() {
  return v.object({
    firstname: firstNameFieldSchema(),
    lastname: lastNameFieldSchema(),
    email: emailFieldSchema(),
    newPassword: v.optional(newPasswordSchema()),
  })
}
export type AccountFieldsSchema = ReturnType<typeof accountFieldsSchema>
