import { describe, expect, it } from 'vitest'
import { TIERS, TIER_LIMITS, isTier, limitFor } from './tiers'

describe('TIER_LIMITS', () => {
  it('matches the documented per-minute ceilings for all tiers', () => {
    expect(TIERS).toEqual(['anonymous', 'free', 'bulk'])
    expect(TIER_LIMITS.anonymous.perMinute).toBe(100)
    expect(TIER_LIMITS.free.perMinute).toBe(600)
    expect(TIER_LIMITS.bulk.perMinute).toBe(6000)
  })
})

describe('isTier', () => {
  it('accepts the three defined tier names', () => {
    expect(isTier('anonymous')).toBe(true)
    expect(isTier('free')).toBe(true)
    expect(isTier('bulk')).toBe(true)
  })

  it('rejects unknown, empty, or differently cased tier names', () => {
    expect(isTier('pro')).toBe(false)
    expect(isTier('FREE')).toBe(false)
    expect(isTier('')).toBe(false)
    expect(isTier(' anonymous ')).toBe(false)
  })
})

describe('limitFor', () => {
  it('returns the matching perMinute limit for each tier', () => {
    expect(limitFor('anonymous')).toBe(100)
    expect(limitFor('free')).toBe(600)
    expect(limitFor('bulk')).toBe(6000)
  })
})
