import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createSupabaseMock, type MockResult, type QueryCall } from '../test/supabase-mock'

let mockResult: MockResult = { data: [], error: null }
let rpcResult: { data: unknown; error: unknown } | undefined
let calls: QueryCall[] = []

vi.mock('../lib/supabase', () => ({
  get supabase() {
    return createSupabaseMock(mockResult, calls, rpcResult)
  },
}))

import app from '../app'


beforeEach(() => {
  rpcResult = undefined
  calls = []
  mockResult = {
    data: [
      { country_code: 'IN', country: 'India' },
      { country_code: 'DE', country: 'Germany' },
      { country_code: 'IN', country: 'India' },
    ],
    error: null,
  }
})

describe('GET /v1/countries', () => {
  it('uses the api_published_countries database function when it is applied, with no table paging', async () => {
    rpcResult = { data: [{ country_code: 'GB', country: 'England' }, { country_code: 'AR', country: 'Argentina' }], error: null }
    const res = await app.request('/v1/countries')
    expect(res.status).toBe(200)
    expect((await res.json()).data).toEqual([
      { country_code: 'AR', country: 'Argentina' },
      { country_code: 'GB', country: 'England' },
    ])
    expect(calls.some((c) => c.method === 'rpc' && c.args[0] === 'api_published_countries')).toBe(true)
    expect(calls.some((c) => c.method === 'range')).toBe(false)
  })

  it('falls back to paging the table when the function is missing', async () => {
    const res = await app.request('/v1/countries')
    expect(res.status).toBe(200)
    expect(calls.some((c) => c.method === 'range')).toBe(true)
  })

  it('deduplicates and sorts by country code', async () => {
    const res = await app.request('/v1/countries')
    expect(res.status).toBe(200)

    const body = await res.json()
    expect(body.data).toEqual([
      { country_code: 'DE', country: 'Germany' },
      { country_code: 'IN', country: 'India' },
    ])
  })

  it('sets the shared cache policy with stale-while-revalidate', async () => {
    const res = await app.request('/v1/countries')
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=3600')
    expect(res.headers.get('Cache-Control')).toContain('stale-while-revalidate')
  })

  it('returns an ETag and 304s a matching If-None-Match', async () => {
    const first = await app.request('/v1/countries')
    const etag = first.headers.get('ETag')
    expect(etag).toBeTruthy()

    const second = await app.request('/v1/countries', { headers: { 'If-None-Match': etag! } })
    expect(second.status).toBe(304)
  })

  it('returns 500 when the query fails', async () => {
    mockResult = { data: null, error: { message: 'boom' } }
    const res = await app.request('/v1/countries')
    expect(res.status).toBe(500)
  })

  it('reads every page, not just the first 1000 rows (issue #33)', async () => {
    const fullPage = Array.from({ length: 1000 }, () => ({ country_code: 'DE', country: 'Germany' }))
    mockResult = {
      data: null,
      error: null,
      pages: [fullPage, [{ country_code: 'NP', country: 'Nepal' }]],
    }

    const res = await app.request('/v1/countries')
    const body = await res.json()
    expect(body.data).toEqual([
      { country_code: 'DE', country: 'Germany' },
      { country_code: 'NP', country: 'Nepal' },
    ])
  })
})

describe('app shell', () => {
  it('serves the index route with the endpoint list', async () => {
    const res = await app.request('/')
    expect(res.status).toBe(200)

    const body = await res.json()
    expect(body.name).toBe('TourneyRadar API')
    expect(body.endpoints).toContain('GET /v1/search?q=')
  })

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await app.request('/v1/nope')
    expect(res.status).toBe(404)

    const body = await res.json()
    expect(body.error).toBe('Not found')
  })

  it('sets permissive CORS headers', async () => {
    const res = await app.request('/', { headers: { Origin: 'https://example.com' } })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*')
  })
})
