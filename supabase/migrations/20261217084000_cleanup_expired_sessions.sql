alter function public.create_share_link(uuid,jsonb,text) set search_path = pg_catalog, public;
select cron.schedule('cleanup_expired_sessions', '* * * * *', $job$
  delete from public.realtime_sessions where expires_at <= now();
$job$);
