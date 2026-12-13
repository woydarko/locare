import { describe, expect, it } from 'vitest'
import { GEAR_CATALOG, buildGearContent, parseGearContent } from './gear'

const bytes = (s: string) => new TextEncoder().encode(s)

describe('GEAR_CATALOG', () => {
  it('has the three launch weapons and two stretch trinkets with GDD rarity and slot', () => {
    expect(GEAR_CATALOG['storm-spear']).toMatchObject({ rarity: 'epic', slot: 'weapon' })
    expect(GEAR_CATALOG['ember-keris']).toMatchObject({ rarity: 'rare', slot: 'weapon' })
    expect(GEAR_CATALOG['rattan-ward']).toMatchObject({ rarity: 'rare', slot: 'weapon' })
    expect(GEAR_CATALOG['wind-sandals']).toMatchObject({ rarity: 'rare', slot: 'trinket' })
    expect(GEAR_CATALOG['lantern-of-echoes']).toMatchObject({ rarity: 'uncommon', slot: 'trinket' })
  })
})

describe('DOB content', () => {
  const json = '{"game":"locare","gear":"storm-spear","v":1,"rarity":"epic","slot":"weapon","edition":3}'

  it('builds content with a fixed key order', () => {
    expect(buildGearContent({ gear: 'storm-spear', v: 1, rarity: 'epic', slot: 'weapon', edition: 3 })).toBe(json)
  })

  it('parses its own content back', () => {
    expect(parseGearContent(bytes(json))).toEqual({ game: 'locare', gear: 'storm-spear', v: 1, rarity: 'epic', slot: 'weapon', edition: 3 })
  })

  it('returns null for other games, unknown gear, invalid JSON, or a bad edition', () => {
    expect(parseGearContent(bytes(json.replace('locare', 'other')))).toBeNull()
    expect(parseGearContent(bytes(json.replace('storm-spear', 'laser-sword')))).toBeNull()
    expect(parseGearContent(bytes('{not json'))).toBeNull()
    expect(parseGearContent(bytes(json.replace('"edition":3', '"edition":-1')))).toBeNull()
  })

  it('rejects inherited object names as gear ids', () => {
    expect(parseGearContent(bytes(json.replace('storm-spear', 'constructor')))).toBeNull()
    expect(parseGearContent(bytes(json.replace('storm-spear', 'toString')))).toBeNull()
  })

  it('ignores unknown keys', () => {
    const extra = json.replace('}', ',"note":"hi"}')
    expect(parseGearContent(bytes(extra))).toMatchObject({ gear: 'storm-spear', edition: 3 })
  })
})
