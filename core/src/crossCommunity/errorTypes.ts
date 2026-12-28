import { StatusMap } from 'elysia'

import { DomainError } from 'shared'

export class CrossCommunityApiError extends DomainError {
  public constructor(
    public readonly status: keyof StatusMap,
    public readonly message: string,
  ) {
    super(message)
  }
}

// short form for cross community api error
export function xcomApiError(status: keyof StatusMap, message: string) {
  return {
    success: false as const,
    error: new CrossCommunityApiError(status, message),
  }
}

export enum CrossCommunityErrorType {
  previousUserTxNotFinished,
  insufficientBalance,
  apiCallFailed,
  foreignPrepareSendCoinFailed,
  insertPendingTxFailed,
  insertTxFailed,
  foreignRevertSendCoinFailed,
  foreignRevertSettledSendCoinFailed,
  authFailed,
  notFound,
  unknown,
  invalidTransactionOrder,
  transactionLinkNotOpen,
}

export class CrossCommunityError extends DomainError {
  public constructor(
    public readonly type: CrossCommunityErrorType,
    public readonly message: string,
    public readonly cause?: unknown,
  ) {
    super(message)
  }
}
// short form for cross community error
export function xcomError(type: CrossCommunityErrorType, message: string, cause?: unknown) {
  return {
    success: false as const,
    error: new CrossCommunityError(type, message, cause),
  }
}
