export function issuedAt(row: { updatedAt?: Date | null; createdAt: Date }): Date {
  return row.updatedAt || row.createdAt
}
