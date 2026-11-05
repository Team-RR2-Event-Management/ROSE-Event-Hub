create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule('expire-offers', '*/15 * * * *', $$ select public.expire_offers(); $$);

select cron.schedule('purge-old-bookings', '0 19 * * *', $$ select public.purge_old_bookings(); $$);
