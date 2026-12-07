-- Viviane: administradora (app Filamentos no telemóvel dela e /admin).
insert into public.admins (email) values ('vivianebusquett@gmail.com')
on conflict do nothing;
