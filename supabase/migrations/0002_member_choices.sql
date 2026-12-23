-- Only the authenticated RPC can append decisions. No measurements leave the page.
create table public.member_choices (
  seq bigint generated always as identity primary key,
  member uuid not null references auth.users on delete cascade,
  purpose text not null check (purpose in ('terms','timeline')),
  revision integer not null,
  accepted boolean not null,
  recorded_at timestamptz not null default clock_timestamp()
);
create index member_choices_latest on public.member_choices(member,revision,purpose,seq desc);
alter table public.member_choices enable row level security;
revoke all on public.member_choices from public, anon, authenticated;

create function public.airify_choices(action text default 'read', nickname text default '', policy_version integer default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  agreed boolean;
  allowed boolean;
begin
  if uid is null or policy_version is distinct from 1 then
    raise exception 'Authentication or policy version required';
  end if;
  perform 1 from public.profiles p where p.id=uid for update;
  if not found then raise exception 'Profile unavailable'; end if;
  agreed := exists(select from public.member_choices c where c.member=uid and c.revision=1 and c.purpose='terms');
  if action='accept' and not agreed then
    if nickname is null or length(trim(nickname))>24 then raise exception 'Invalid nickname'; end if;
    if trim(nickname)<>'' then
      update public.profiles set display_name=trim(nickname), updated_at=now() where id=uid;
    end if;
    insert into public.member_choices(member,purpose,revision,accepted) values(uid,'terms',1,true);
    agreed := true;
  elsif action in ('allow','withdraw') and agreed then
    insert into public.member_choices(member,purpose,revision,accepted) values(uid,'timeline',1,action='allow');
  elsif action is distinct from 'read' and not (action='accept' and agreed) then
    raise exception 'Invalid decision';
  end if;
  select c.accepted into allowed from public.member_choices c
    where c.member=uid and c.revision=1 and c.purpose='timeline' order by seq desc limit 1;
  return jsonb_build_object('member',uid,'terms',agreed,'timeline',coalesce(allowed,false),
    'nickname',(select display_name from public.profiles where id=uid));
end;
$$;
revoke all on function public.airify_choices(text,text,integer) from public, anon;
grant execute on function public.airify_choices(text,text,integer) to authenticated;
notify pgrst, 'reload schema';
