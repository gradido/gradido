// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { projectAliasSchema } from './projectBranding.schema'

describe('projectAliasSchema', () => {
  it('takes a name up to 32 characters', () => {
    expect(v.is(projectAliasSchema, 'garden')).toBe(true)
    expect(v.is(projectAliasSchema, 'a'.repeat(33))).toBe(false)
  })

  // the wallet's router reads `?project=true` as a boolean, not as the name
  it('refuses "true" and "false", which a link cannot carry as a name', () => {
    expect(v.is(projectAliasSchema, 'true')).toBe(false)
    expect(v.is(projectAliasSchema, 'false')).toBe(false)
    expect(v.is(projectAliasSchema, 'truely')).toBe(true)
  })
})
