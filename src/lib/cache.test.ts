import { describe, expect, it } from 'vitest'
import { CACHE_CONTROL, etagFor } from './cache'

describe('CACHE_CONTROL', () => {
  it('keeps the one-hour edge freshness and one-day stale-while-revalidate directives', () => {
    expect(CACHE_CONTROL).toBe('public, s-maxage=3600, stale-while-revalidate=86400')
  })
})

describe('etagFor', () => {
  it('returns a quoted tag that is identical for equal bodies', () => {
    const a = etagFor({ data: [1, 2], meta: { total: 2 } })
    const b = etagFor({ data: [1, 2], meta: { total: 2 } })
    expect(a).toMatch(/^"[A-Za-z0-9_-]+"$/)
    expect(a).toBe(b)
  })

  it('produces different tags for different bodies', () => {
    expect(etagFor({ count: 1 })).not.toBe(etagFor({ count: 2 }))
    expect(etagFor([1, 2])).not.toBe(etagFor([2, 1]))
  })

  it('hashes JSON.stringify output directly, so object key insertion order affects the tag', () => {
    // cache.ts hashes JSON.stringify(body) without canonicalizing key order.
    expect(etagFor({ a: 1, b: 2 })).not.toBe(etagFor({ b: 2, a: 1 }))
  })
})
