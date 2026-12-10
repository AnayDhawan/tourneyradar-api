# Changelog

All notable changes to this project are documented here. Format based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- `time_control`, `rounds`, `organizer_name` and `source_url` are documented as nullable in the OpenAPI schema and in the TypeScript client, matching the data: 2,535 published rows have no organizer today, and rows from the English Chess Federation calendar and organizer submissions carry no time control, round count or source URL. `source` documents its three values (`chess-results`, `ecf`, `organizer-submission`).
- `/v1/countries` and `/v1/stats` read the country list from the `api_published_countries` database function (`supabase/migrations/0002_published_countries.sql`, applied by hand) in one query, instead of paging through every published row, which took 10 to 17 seconds on a cold cache. Until the function exists they fall back to paging, so the response is the same either way.
- Tournament objects now carry only the columns `tournamentSchema` documents,
  instead of every table column. Undocumented keys such as `description`,
  `venue_name`, `entry_fee` and all organizer contact fields are gone from
  `/v1/tournaments`, `/v1/tournaments/{id}` and `/v1/search`. Six populated
  public columns are added and documented (`format`, `min_rating`,
  `max_rating`, `external_link`, `source`, `scraped_at`), and `category` is
  documented as nullable, which it already was in practice
  ([#34](https://github.com/AnayDhawan/tourneyradar-api/issues/34)).

### Fixed
- `/v1/tournaments` returns 400 for invalid calendar dates and reversed date ranges.
  When `upcoming=true`, the later start bound applies.
- `/v1/countries` and `/v1/stats` reported 70 countries because each read one
  select, which PostgREST caps at 1000 of the ~18,000 rows. Both now page
  through the table ([#33](https://github.com/AnayDhawan/tourneyradar-api/issues/33)).
- `fide_rated=false` now selects non-FIDE tournaments, and `upcoming=false`
  leaves dates unrestricted unless an explicit date range is supplied. Both
  parameters accept only a single lowercase `true` or `false`; other values
  return 400 ([#31](https://github.com/AnayDhawan/tourneyradar-api/issues/31)).
- Vercel deployment was broken by the OpenAPI migration below: Vercel's
  dashboard Framework Preset is set to `hono`, which auto-detects an
  entrypoint by scanning for a literal `import { Hono } from 'hono'` in a
  root-level `app.js`/`index.js`. Moving to `OpenAPIHono` removed the only
  such import, and the repo's old `vercel.json` (`functions`/`routes`
  pointing at `dist/index.js`) turned out to have been silently unused this
  whole time, superseded by that same zero-config detection, so it wasn't a
  working fallback either. Replaced with the standard `api/index.ts` +
  [`hono/vercel`](https://hono.dev/docs/getting-started/vercel) `handle()`
  pattern, `framework: null` to opt out of the Hono auto-detection for good,
  and a `rewrites` rule mapping every path to the function. Verified against
  a real local `vercel build`, not just `npm test`.
- That `api/index.ts` fix deployed but still 500'd on every route (checked
  via `vercel logs` against the real production runtime, not just local
  tooling): `@scalar/hono-api-reference` is ESM-only, and a static top-level
  `import` of it in `src/app.ts` crashed the whole CommonJS module at load
  time on Vercel's runtime, taking every route down with it, not just
  `/docs`. Now imported lazily with a dynamic `import()` inside the `/docs`
  handler, which works from CommonJS regardless of runtime `require(esm)`
  support. Also switched `api/index.ts` from `export default` to a named
  `export const fetch`: a default export gets Vercel's legacy `(req, res)`
  handler treatment, which doesn't hand Hono a real Fetch `Request` (no
  `.headers.get()`), breaking the CORS middleware on every request.

### Added
- `/openapi.json`: OpenAPI 3.1 document generated from the same zod schemas the
  routes validate against, via `@hono/zod-openapi`. Covers all four routes,
  both response shapes, and every status code they can return. A test
  validates the served document with `@apidevtools/swagger-parser`
  ([#16](https://github.com/AnayDhawan/tourneyradar-api/issues/16)).
- `/docs`: interactive API reference (Scalar) rendered from `/openapi.json`,
  with "try it" against live data. Linked from the index route and the README
  ([#17](https://github.com/AnayDhawan/tourneyradar-api/issues/17)).
- `ETag` on all four routes with 304 support for a matching `If-None-Match`
  ([#22](https://github.com/AnayDhawan/tourneyradar-api/issues/22)).
- `GET /v1/stats`: total published tournaments, upcoming count, distinct
  country count, count by category, and the most recent scrape timestamp.
  Aggregated in the database (`count: 'exact', head: true` per figure), not
  by fetching every row
  ([#23](https://github.com/AnayDhawan/tourneyradar-api/issues/23)).
- Rate limiting is back, this time backed by Upstash Redis instead of process
  memory: 100 requests/minute/IP, real `X-RateLimit-Limit` and
  `X-RateLimit-Remaining` headers, `429` with `Retry-After` once exceeded.
  Fails open (unlimited) if the store is unreachable. Opt-in via
  `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`; without them the
  limiter is a no-op, matching what the README has said since the broken
  in-memory limiter was removed
  ([#19](https://github.com/AnayDhawan/tourneyradar-api/issues/19)).
- `SECURITY.md`, calling out the Supabase service role key as the
  highest-severity report possible against this repo; GitHub issue forms for
  bug reports (endpoint, exact request, observed vs. expected response) and
  feature requests; an issue template `config.yml` redirecting site issues to
  the main TourneyRadar repo; a PR template. Private vulnerability reporting
  enabled on the repo
  ([#20](https://github.com/AnayDhawan/tourneyradar-api/issues/20)).
- `GETTING_STARTED.md`: local setup, deployment (Vercel single serverless
  function), and a working curl example for every endpoint including
  `/v1/stats`, `/docs`, and `/openapi.json`. Linked from the README
  ([#29](https://github.com/AnayDhawan/tourneyradar-api/issues/29)).
- README "Built with this API" section seeded with the main TourneyRadar
  site, plus submission instructions and an explicit entry format. GitHub
  Discussions enabled (with the default Q&A and Show and tell categories)
  and repository topics expanded: `rest-api`, `openapi`, `typescript`,
  `vercel`, `public-api`, `chess-tournaments`, `free-api`
  ([#25](https://github.com/AnayDhawan/tourneyradar-api/issues/25)).
- `/v1/search` route for free-text tournament search ([#7](https://github.com/AnayDhawan/tourneyradar-api/pull/7)).
- `date_from`, `date_to`, and `organizer` filters on the tournaments endpoint
  ([#9](https://github.com/AnayDhawan/tourneyradar-api/pull/9)).
- CONTRIBUTING.md and CODE_OF_CONDUCT.md ([#8](https://github.com/AnayDhawan/tourneyradar-api/pull/8)).
- CI: build pipeline running typecheck, tests, and build on every push/PR to `main`;
  the repo previously had no `.github` directory and no automated checks at all
  ([#13](https://github.com/AnayDhawan/tourneyradar-api/issues/13)).
- 36 vitest tests across all four route handlers plus both zod schemas, run against a
  proxy-based Supabase mock so the suite needs no database or env vars
  ([#12](https://github.com/AnayDhawan/tourneyradar-api/issues/12)).
- `.env.example` documenting the three variables the code actually reads
  (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PORT`); CONTRIBUTING.md referenced it
  but it didn't exist, so setup failed at step one
  ([#11](https://github.com/AnayDhawan/tourneyradar-api/issues/11)).
- README contributors section: auto-updating avatar grid from the GitHub contributors
  graph.

### Fixed
- Country filter now validates 2-character ISO codes; previously accepted 3-character
  codes silently.
- CommonJS module type restored to match the `tsc` NodeNext CJS build output (was
  breaking the build).
- Tournament list `limit` cap raised from 100 to 1000.
- Removed a broken in-memory rate-limiting middleware that wasn't actually limiting
  anything.
- `GET /v1/tournaments/:id` passed the `:id` param straight to PostgREST with no
  validation, unlike the list and search routes; now constrained to the scraper's
  `cr_<id>` slug shape via zod
  ([#14](https://github.com/AnayDhawan/tourneyradar-api/issues/14)).

### Changed
- Cache policy unified across all four routes to `s-maxage=3600,
  stale-while-revalidate=86400`, derived from the real weekly scrape cadence
  instead of four different per-route guesses. Extracted into
  `src/lib/cache.ts` so the routes cannot drift apart again
  ([#22](https://github.com/AnayDhawan/tourneyradar-api/issues/22)).
- Relicensed from MIT to Apache-2.0.
- README expanded with tournament/country counts and fuller endpoint documentation,
  plus expanded quick-start API examples.
- README rate-limiting section corrected: it advertised 60 req/min/IP and
  `X-RateLimit-*` headers that were never sent after the limiter above was removed. Now
  states the real position (no limits today, responses edge-cached, future limits
  announced in the changelog first)
  ([#10](https://github.com/AnayDhawan/tourneyradar-api/issues/10)).
- `src/index.ts` split: the Hono app now lives in `src/app.ts` so tests can drive it
  via `app.request()` without starting a server; `index.ts` only binds the port.

## [2.0.0] - 2026-06-01

### Added
- README with full API documentation.

### Fixed
- ESM config corrected for Vercel deployment.
- Deployment bug fix.
- Removed a redundant CommonJS type declaration from `package.json`.

[2.0.0]: https://github.com/AnayDhawan/tourneyradar-api/releases/tag/v2
