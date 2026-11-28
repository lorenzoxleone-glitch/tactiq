-- TACTIQ: ti rende amministratore. Esegui DOPO esserti registrato nell'app.
-- Sostituisci l'email qui sotto con quella che hai usato per registrarti.
insert into public.admins (user_id)
select id from auth.users where email = 'LA-TUA-EMAIL@esempio.it'
on conflict do nothing;
