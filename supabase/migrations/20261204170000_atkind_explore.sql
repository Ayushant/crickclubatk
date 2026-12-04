-- Rights-gated V1 public Explore feed. No content is published by this migration.
create table public.v1_explore_sources (
  host text primary key,
  label text not null,
  reviewer text,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  check(host ~ '^[a-z0-9][a-z0-9.-]*[a-z0-9]$' and position('..' in host)=0),
  check(approved_at is null or reviewer is not null)
);
create table public.v1_explore_posts (
  id uuid primary key default gen_random_uuid(),
  source_host text not null references public.v1_explore_sources(host),
  source_url text not null unique,
  title text not null check(char_length(btrim(title)) between 1 and 160),
  summary text not null check(char_length(btrim(summary)) between 1 and 1000),
  category text not null check(category in ('news','learn','watch','community')),
  language text not null default 'en' check(language in ('en','hi')),
  rights_label text not null check(char_length(btrim(rights_label)) between 4 and 160),
  reviewer text,
  approved_at timestamptz,
  published_at timestamptz,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  check(source_url ~ '^https://[a-zA-Z0-9.-]+(/|\?|$)'),
  check(lower(split_part(split_part(source_url,'/',3),'?',1))=source_host),
  check(published_at is null or (reviewer is not null and approved_at is not null))
);
create index v1_explore_published on public.v1_explore_posts(published_at desc,id desc) where published_at is not null and hidden_at is null;
alter table public.v1_explore_sources enable row level security;
alter table public.v1_explore_posts enable row level security;
create policy v1_explore_sources_public on public.v1_explore_sources for select to anon,authenticated using(approved_at is not null);
create policy v1_explore_posts_public on public.v1_explore_posts for select to anon,authenticated using(published_at<=now() and hidden_at is null and approved_at is not null and exists(select 1 from public.v1_explore_sources s where s.host=source_host and s.approved_at is not null));
grant select on public.v1_explore_sources,public.v1_explore_posts to anon,authenticated;
