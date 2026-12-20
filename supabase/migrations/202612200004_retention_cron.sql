begin;
create extension if not exists pg_cron;
select cron.schedule('prep-room-expiry','* * * * *','select prep_private.expire_chat()');
commit;
