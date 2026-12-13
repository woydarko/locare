import { describe, expect, it } from 'vitest'
import { toGearItem } from './gear'

const content = new TextEncoder().encode('{"game":"locare","gear":"storm-spear","v":1,"rarity":"epic","slot":"weapon","edition":1}')

describe('toGearItem', () => {
  it('maps a Locare spore to a gear item with owner lock hash', () => {
    expect(toGearItem({ sporeId: '0xaa', ownerLockHash: '0xbb', content })).toEqual({
      sporeId: '0xaa', ownerLockHash: '0xbb', gear: 'storm-spear', rarity: 'epic', slot: 'weapon', edition: 1,
    })
  })
  it('drops spores whose content is not Locare gear', () => {
    expect(toGearItem({ sporeId: '0xaa', ownerLockHash: '0xbb', content: new TextEncoder().encode('hello') })).toBeNull()
  })
})
