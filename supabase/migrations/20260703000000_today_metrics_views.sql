-- FAR-282 — metrics views for "Today on Faraday".
-- STATUS: NOT APPLIED. Governance: Myke must approve before this runs against
-- project ycadmmngkdhvpcsrcuaq. Until applied, the app computes the same
-- numbers from base tables (lib/metrics.ts fallback path) and labels the
-- section "metrics views pending migration approval".
--
-- "Today" is the America/Chicago calendar date throughout.

-- Aggregate Daily Challenge stats for today: plays, unique players, top score
-- (with subscriber handle + puzzle type), and count of alive streaks.
create or replace view public.v_dc_today_totals
with (security_invoker = true) as
with today as (
  select (now() at time zone 'America/Chicago')::date as d
),
completions as (
  select c.subscriber_id, c.puzzle_type, c.score
  from public.dc_completions c, today t
  where c.puzzle_date = t.d
),
top_play as (
  select c.score, c.puzzle_type, s.handle
  from completions c
  left join public.dc_subscribers s on s.id = c.subscriber_id
  where c.score is not null
  order by c.score desc
  limit 1
)
select
  (select count(*) from completions)::int                     as plays,
  (select count(distinct subscriber_id) from completions)::int as players,
  (select score from top_play)                                 as high_score,
  (select handle::text from top_play)                          as high_score_handle,
  (select puzzle_type from top_play)                           as high_score_puzzle_type,
  (select count(*) from public.dc_subscribers sub, today t
     where sub.play_streak >= 1
       and sub.play_streak_last_day >= t.d - 1)::int           as active_streaks;

-- Per-puzzle-type breakdown for today: players and high score with handle.
create or replace view public.v_dc_today_by_puzzle
with (security_invoker = true) as
with today as (
  select (now() at time zone 'America/Chicago')::date as d
),
ranked as (
  select
    c.puzzle_type,
    c.subscriber_id,
    c.score,
    row_number() over (partition by c.puzzle_type order by c.score desc nulls last) as rn
  from public.dc_completions c, today t
  where c.puzzle_date = t.d
)
select
  r.puzzle_type,
  count(distinct r.subscriber_id)::int as players,
  max(r.score)                         as high_score,
  max(s.handle::text) filter (where r.rn = 1) as high_score_handle
from ranked r
left join public.dc_subscribers s on s.id = r.subscriber_id and r.rn = 1
group by r.puzzle_type;
