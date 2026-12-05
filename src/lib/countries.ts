// The countries that have a published tournament, for /v1/countries and /v1/stats.
//
// The database function api_published_countries (supabase/migrations/0002_published_countries.sql) returns them in one
// query. Until it is applied, and if the call fails for any other reason, this falls back to paging through every
// published row, which is correct but took 10 to 17 seconds on a cold cache.
import { supabase } from './supabase'
import { selectAllPages } from './paged'

export type CountryRow = { country_code: string | null; country: string | null }

export async function publishedCountries(): Promise<{ data: CountryRow[]; error: unknown; via: 'rpc' | 'pages' }> {
  const rpc = await supabase.rpc('api_published_countries')
  if (!rpc.error && Array.isArray(rpc.data)) return { data: rpc.data as CountryRow[], error: null, via: 'rpc' }

  const paged = await selectAllPages<CountryRow>((from, to) =>
    supabase
      .from('tournaments')
      .select('country_code, country')
      .eq('status', 'published')
      .not('country_code', 'is', null)
      .order('id', { ascending: true })
      .range(from, to)
  )
  return { ...paged, via: 'pages' }
}
