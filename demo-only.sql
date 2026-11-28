-- ONLY for fictional public demo data. Never use for real patient records.
begin;
do $$ declare t text; begin foreach t in array array['Patients','Doctors','Appointments','MedicalRecords','AppointmentSymptoms'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('grant select,insert,update,delete on public.%I to anon',t);
 execute format('drop policy if exists demo_public on public.%I',t);
 execute format('create policy demo_public on public.%I for all to anon using (true) with check (true)',t);
end loop; end $$;
grant usage,select on all sequences in schema public to anon;
create unique index if not exists clinic_demo_slot on public."Appointments" ("DoctorID","AppointmentDate","AppointmentTime");
commit;
