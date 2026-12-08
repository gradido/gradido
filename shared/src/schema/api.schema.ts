import * as v from 'valibot'
import { decimalStringSchema } from './base.schema'
import { projectBrandingSchema } from './projectBranding.schema'

// The parameters and answers of the backend's REST routes (shared/src/api): the backend checks
// with them what it takes and sends, the wallet what it receives. Nothing of Elysia here, so that
// `shared/browser` can export them.

export const versionSchema = v.object({
  commit: v.string(),
  source: v.picklist(['git', 'env', 'unknown']),
})
export type VersionResult = v.InferOutput<typeof versionSchema>

export const projectBrandingBannerParameterSchema = v.object({
  alias: projectBrandingSchema.entries.alias,
})
export type ProjectBrandingBannerParameter = v.InferOutput<
  typeof projectBrandingBannerParameterSchema
>

export const projectBrandingBannerResultSchema = v.object({
  logoUrl: projectBrandingSchema.entries.logoUrl,
})
export type ProjectBrandingBannerResult = v.InferOutput<typeof projectBrandingBannerResultSchema>

export const balanceResultSchema = v.object({ balance: decimalStringSchema })
export type BalanceResult = v.InferOutput<typeof balanceResultSchema>

// null: GDT is off, or the GDT server could not be asked -- no amount, not 0
export const gdtBalanceResultSchema = v.object({ balanceGDT: v.nullable(v.number()) })
export type GdtBalanceResult = v.InferOutput<typeof gdtBalanceResultSchema>
