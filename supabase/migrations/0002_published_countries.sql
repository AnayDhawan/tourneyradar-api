-- One row per country with a published tournament, computed in the database.
--
-- /v1/countries and /v1/stats used to page through every published row (about 18 pages of 1000) just to collect the
-- distinct country codes, because PostgREST has no SELECT DISTINCT. A cold cache took 10 to 17 seconds. This function
-- returns the same pairs in one query. The API calls it over RPC and falls back to paging when it is missing, so the API
-- works the same before and after this is applied.
--
-- security invoker: it runs as the caller (anon), so the published-only read policy on tournaments still applies.
-- For a code listed under several country names (GB: England, Scotland, Wales), the row with the highest id wins,
-- which is what the paged path returned.
--
-- Apply by hand in the Supabase SQL editor of the TourneyRadar project.

create or replace function public.api_published_countries()
returns table (country_code text, country text)
language sql
stable
security invoker
set search_path = public
as $$
  select distinct on (t.country_code) t.country_code, t.country
    from public.tournaments t
   where t.status = 'published'
     and t.country_code is not null
   order by t.country_code, t.id desc;
$$;

grant execute on function public.api_published_countries() to anon, authenticated;

-- Check: one row per country code, the same count /v1/stats reports as countries.
select count(*) as countries from public.api_published_countries();
