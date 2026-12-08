// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { projectAliasSchema, projectAliasSchemaWithMessages } from './projectBranding.schema'

describe('projectAliasSchema', () => {
  it('takes a name of 3 to 32 characters', () => {
    expect(v.is(projectAliasSchema, 'garden')).toBe(true)
    expect(v.is(projectAliasSchema, 'a'.repeat(32))).toBe(true)
    expect(v.is(projectAliasSchema, 'a'.repeat(33))).toBe(false)
    expect(v.is(projectAliasSchema, 'ab')).toBe(false)
  })

  it('takes letters, digits, hyphens and underscores only, and gives them out in lower case', () => {
    expect(v.parse(projectAliasSchema, 'My-Garden_2')).toBe('my-garden_2')
    for (const name of ['my garden', 'a/b', 'a?b', 'a%2F', 'gärten']) {
      expect(v.is(projectAliasSchema, name)).toBe(false)
    }
  })

  // the wallet's router reads `?project=true` as a boolean, not as the name
  it('refuses "true" and "false", which a link cannot carry as a name', () => {
    expect(v.is(projectAliasSchema, 'true')).toBe(false)
    expect(v.is(projectAliasSchema, 'false')).toBe(false)
    expect(v.is(projectAliasSchema, 'truely')).toBe(true)
  })

  it('says what is wrong in the sentences it is given', () => {
    const schema = projectAliasSchemaWithMessages({ characters: 'nur a-z', tooShort: 'zu kurz' })
    expect(v.safeParse(schema, 'a b').issues?.map(({ message }) => message)).toEqual(['nur a-z'])
    expect(v.safeParse(schema, 'ab').issues?.map(({ message }) => message)).toEqual(['zu kurz'])
  })
})
