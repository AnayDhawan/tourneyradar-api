import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { supabase } from '../lib/supabase'
import { errorSchema, paginatedResponseSchema, singleResponseSchema, tournamentSchema, TOURNAMENT_COLUMNS } from '../schemas'
import { CACHE_CONTROL, etagFor } from '../lib/cache'

const tournaments = new OpenAPIHono()

// Parse query strings explicitly while keeping the OpenAPI schema boolean.
const booleanQuerySchema = z.preprocess((value) => {
  if (value === 'true') return true
  if (value === 'false') return false
  return value
}, z.boolean())

const listQuerySchema = z.object({
  country: z.string().length(2).toUpperCase().optional().openapi({ example: 'IN', description: '2-letter ISO country code' }),
  category: z.enum(['Classical', 'Rapid', 'Blitz']).optional().openapi({ example: 'Classical' }),
  upcoming: booleanQuerySchema.optional().openapi({ example: true }),
  fide_rated: booleanQuerySchema.optional().openapi({ example: true }),
  date_from: z.iso.date().optional().openapi({ example: '2026-01-01', description: 'Earliest start date, inclusive' }),
  date_to: z.iso.date().optional().openapi({ example: '2026-12-31', description: 'Latest start date, inclusive' }),
  organizer: z.string().min(1).optional().openapi({ example: 'Chess Association' }),
  limit: z.coerce.number().min(1).max(1000).default(50).openapi({ example: 50 }),
  page: z.coerce.number().min(1).default(1).openapi({ example: 1 }),
}).refine(({ date_from, date_to }) => !date_from || !date_to || date_from <= date_to, {
  message: 'date_to must be on or after date_from',
  path: ['date_to'],
})

const listRoute = createRoute({
  method: 'get',
  path: '/',
  tags: ['Tournaments'],
  operationId: 'listTournaments',
  summary: 'List tournaments',
  request: { query: listQuerySchema },
  responses: {
    200: {
      description: 'A page of published tournaments',
      content: { 'application/json': { schema: paginatedResponseSchema(tournamentSchema) } },
    },
    400: {
      description: 'Invalid query parameters',
      content: { 'application/json': { schema: errorSchema } },
    },
    500: {
      description: 'Query failed',
      content: { 'application/json': { schema: errorSchema } },
    },
    304: {
      description: 'Not modified, matches the If-None-Match ETag',
    },
  },
})

tournaments.openapi(listRoute, async (c) => {
  const { country, category, upcoming, fide_rated, date_from, date_to, organizer, limit, page } = c.req.valid('query')
  const offset = (page - 1) * limit

  let query = supabase
    .from('tournaments')
    .select(TOURNAMENT_COLUMNS, { count: 'exact' })
    .eq('status', 'published')
    .order('date', { ascending: true })
    .range(offset, offset + limit - 1)

  if (country) query = query.eq('country_code', country)
  if (category) query = query.eq('category', category)
  if (fide_rated !== undefined) query = query.eq('fide_rated', fide_rated)
  let earliestDate = date_from
  if (upcoming) {
    const today = new Date().toISOString().slice(0, 10)
    if (!earliestDate || today > earliestDate) earliestDate = today
  }
  if (earliestDate) query = query.gte('date', earliestDate)
  if (date_to) query = query.lte('date', date_to)
  if (organizer) query = query.ilike('organizer_name', `%${organizer}%`)

  const { data, error, count } = await query

  if (error) {
    return c.json({ error: 'Failed to fetch tournaments', status: 500 }, 500)
  }

  const total = count ?? 0

  const body = {
    data,
    meta: {
      page,
      limit,
      total,
      hasMore: offset + limit < total,
    },
  }
  const etag = etagFor(body)
  const headers = { 'Cache-Control': CACHE_CONTROL, ETag: etag }

  if (c.req.header('If-None-Match') === etag) {
    return c.body(null, 304, headers)
  }

  return c.json(body, 200, headers)
})

// Ids are scraper-issued slugs, currently `cr_<chess-results id>`, so they are
// opaque strings rather than integers. Constrain the shape and length instead
// of coercing to a number, which would reject every real id.
const detailParamSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, 'id may only contain letters, digits, hyphens and underscores')
    .openapi({ param: { name: 'id', in: 'path' }, example: 'cr_1371843' }),
})

const detailRoute = createRoute({
  method: 'get',
  path: '/{id}',
  tags: ['Tournaments'],
  operationId: 'getTournament',
  summary: 'Get a single tournament by id',
  request: { params: detailParamSchema },
  responses: {
    200: {
      description: 'The tournament',
      content: { 'application/json': { schema: singleResponseSchema(tournamentSchema) } },
    },
    400: {
      description: 'Invalid id',
      content: { 'application/json': { schema: errorSchema } },
    },
    404: {
      description: 'Tournament not found',
      content: { 'application/json': { schema: errorSchema } },
    },
    304: {
      description: 'Not modified, matches the If-None-Match ETag',
    },
  },
})

tournaments.openapi(detailRoute, async (c) => {
  const { id } = c.req.valid('param')

  const { data, error } = await supabase
    .from('tournaments')
    .select(TOURNAMENT_COLUMNS)
    .eq('id', id)
    .eq('status', 'published')
    .single()

  if (error || !data) {
    return c.json({ error: 'Tournament not found', status: 404 }, 404)
  }

  const body = { data }
  const etag = etagFor(body)
  const headers = { 'Cache-Control': CACHE_CONTROL, ETag: etag }

  if (c.req.header('If-None-Match') === etag) {
    return c.body(null, 304, headers)
  }

  return c.json(body, 200, headers)
})

export default tournaments
