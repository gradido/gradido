import type { GradidoUnit } from './data/GradidoUnit'

export abstract class DomainError extends Error {
  constructor(message?: string) {
    super(message)
    this.name = this.constructor.name
  }
}

export class CompareError extends DomainError {
  constructor(
    message: string,
    public actual?: string,
    public expected?: string,
  ) {
    let messageSum = message
    if (actual) {
      messageSum = messageSum.concat(`, actual: ${actual}`)
    }
    if (expected) {
      messageSum = messageSum.concat(`, expected: ${expected}`)
    }
    super(messageSum)
  }
}
export class InsufficientBalance extends CompareError {
  constructor(
    public userId: number,
    actual: GradidoUnit,
    expected: GradidoUnit,
  ) {
    super(`InsufficientBalance for ${userId}`, actual.toString(), expected.toString())
  }
}

export class UnhandledEnum extends DomainError {
  constructor(
    message: string,
    public enumName?: string,
    public enumValue?: string,
  ) {
    let messageSum = message
    if (enumName) {
      messageSum = messageSum.concat(`, enum type: ${enumName}`)
    }
    if (enumValue) {
      messageSum = messageSum.concat(`, enum value: ${enumValue}`)
    }
    super(messageSum)
  }
}

export class ResourceExhausted extends DomainError {
  constructor(
    public resource: string,
    public caller: string,
    public clientMessage: string,
  ) {
    super(`${resource} is exhausted, called by ${caller}: ${clientMessage}`)
  }
}

/**
 * A request to another community's federation API that produced no usable answer: the
 * community could not be reached, did not answer in time, refused, or answered something
 * that does not hold up. That server is outside this one's control, so this is an
 * expected failure -- returned, never thrown.
 */
export class XComRequestError extends DomainError {
  constructor(
    public readonly communityUuid: string,
    public readonly reason: string,
  ) {
    super(`XCOM_REQUEST_FAILED for community ${communityUuid}: ${reason}`)
  }
}

export class MissingHomeCommunityError extends DomainError {
  constructor() {
    super('Error! A HomeCommunity-Entry still not exist! Please start the DHT-Modul first.')
  }
}

export enum AuthErrorType {
  Unauthorized, // the auth token is missing or invalid
  TimedOut, // the auth token has expired
  Forbidden, // a valid auth token is present, but the call is not possible with it: the role lacks the right, or a lite token was used where the full auth token is needed
  PasswordConfirmationRequired, // a lite token, where the member holds the right but only on a full auth token
}

/**
 * What the server answers where the member holds a right that the device's long-lived sign-in
 * leaves to the password. The wallets read it to open the password window.
 */
export const PASSWORD_CONFIRMATION_REQUIRED = '403.14 - Password confirmation required'

export class AuthError extends DomainError {
  constructor(public readonly type: AuthErrorType) {
    const status = AuthError.toStatus(type)
    super(`${status.code} ${status.response}`)
  }
  static toStatus(type: AuthErrorType): { code: number; response: string } {
    switch (type) {
      case AuthErrorType.Unauthorized:
        return { code: 401, response: 'Unauthorized' }
      case AuthErrorType.TimedOut:
        return { code: 440, response: 'Authorization Timeout' }
      case AuthErrorType.Forbidden:
        return { code: 403, response: 'Forbidden' }
      case AuthErrorType.PasswordConfirmationRequired:
        return { code: 403, response: PASSWORD_CONFIRMATION_REQUIRED }
    }
  }
  get status() {
    return AuthError.toStatus(this.type)
  }
}

// general Result Type Template
export type Result<T, E = Error> = { success: true; value: T } | { success: false; error: E }
export type ResultNoError<T> = { success: true; value: T } | { success: false }

export type VoidResult<E = Error> = { success: true } | { success: false; error: E }

export const wrong = <E>(error: E) => ({
  success: false as const,
  error,
})

export const ok = <T>(value: T) => ({
  success: true as const,
  value,
})
