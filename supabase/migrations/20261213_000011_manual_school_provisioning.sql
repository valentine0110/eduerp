begin;

-- An administrator can maintain family details; authentication invitations still
-- go through the existing protected admin-staff function.
grant insert, update, delete on public.parents, public.parent_students to authenticated;
create policy "Family records administered by school" on public.parents for all to authenticated
  using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Family links administered by school" on public.parent_students for all to authenticated
  using (public.is_active_admin()) with check (public.is_active_admin());

-- Class/section teachers configured in the academic UI are genuine assignments,
-- alongside explicit teacher_assignments and subject teaching assignments.
create or replace function private.is_assigned_teacher_impl(target_class_id uuid, target_section_id uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.teachers teacher join public.profiles profile on profile.id = teacher.user_id
    where teacher.user_id = auth.uid() and teacher.status = 'active' and profile.is_active and profile.role = 'teacher'
    and (
      exists(select 1 from public.teacher_assignments assignment where assignment.teacher_id = teacher.id and assignment.class_id = target_class_id and (target_section_id is null or assignment.section_id is null or assignment.section_id = target_section_id))
      or exists(select 1 from public.classes classroom where classroom.id = target_class_id and classroom.class_teacher_id = teacher.id and classroom.status = 'active')
      or exists(select 1 from public.sections section where section.class_id = target_class_id and section.class_teacher_id = teacher.id and section.status = 'active' and (target_section_id is null or section.id = target_section_id))
      or exists(select 1 from public.subjects subject where subject.class_id = target_class_id and subject.teacher_id = teacher.id and subject.status = 'active' and (target_section_id is null or subject.section_id is null or subject.section_id = target_section_id))
    )
  );
$$;

-- Provider-only installation. A new school gets its own project/database; there
-- is no public signup, billing, or cross-school switching surface.
create or replace function public.provision_school(config jsonb, modules jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  school_id uuid;
  owner_id uuid := (config->>'adminUserId')::uuid;
  owner_email text;
  school_name text := trim(config->>'schoolName');
  starts date := (config->'academicYear'->>'startDate')::date;
  ends date := (config->'academicYear'->>'endDate')::date;
begin
  perform pg_catalog.pg_advisory_xact_lock(195103, 1);
  if exists(select 1 from public.school_settings) then raise exception 'This database already has a school. Use school settings for changes; provisioning never overwrites an installation.'; end if;
  if school_name is null or length(school_name) < 2 then raise exception 'School name is required'; end if;
  if starts is null or ends is null or starts >= ends then raise exception 'A valid academic-year date range is required'; end if;
  select email into owner_email from auth.users where id = owner_id;
  if owner_email is null then raise exception 'Create or invite the administrator in Supabase Auth before provisioning'; end if;
  if lower(owner_email) <> lower(config->>'adminEmail') then raise exception 'Administrator user ID and email do not match'; end if;
  if exists(select 1 from public.profiles where id = owner_id and role <> 'admin') then raise exception 'The selected account already has a non-administrator role'; end if;
  insert into public.profiles(id,email,full_name,role,is_active)
  values(owner_id,owner_email,coalesce(nullif(trim(config->>'adminName'),''),'School Administrator'),'admin',true)
  on conflict (id) do update set role='admin', is_active=true;
  insert into public.school_settings(name,school_code,board,address,city,state,country,phone,email,website,principal_name,vice_principal_name,motto,primary_color,secondary_color,currency_symbol,currency_code)
  values(school_name,config->>'schoolCode',config->>'board',config->>'address',config->>'city',config->>'state',coalesce(config->>'country','India'),config->>'phone',config->>'email',config->>'website',config->>'principalName',null,null,
    coalesce(config->>'primaryColor','#0f766e'),coalesce(config->>'secondaryColor','#38bdf8'),coalesce(config->>'currencySymbol','₹'),coalesce(config->>'currencyCode','INR')) returning id into school_id;
  insert into public.academic_years(name,start_date,end_date,status,is_current)
  values(config->'academicYear'->>'name',starts,ends,'active',true);
  insert into public.school_modules(module_key,name,description,is_core,is_enabled,dependencies,icon,display_order)
  select module_key,name,description,is_core,is_enabled,dependencies,icon,display_order
  from jsonb_to_recordset(modules) as m(module_key text,name text,description text,is_core boolean,is_enabled boolean,dependencies text[],icon text,display_order integer);
  return school_id;
end;
$$;
revoke all on function public.provision_school(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.provision_school(jsonb,jsonb) to service_role;
commit;
