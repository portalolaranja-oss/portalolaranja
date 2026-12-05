-- ============================================================
--  Portal O Laranja — schema do Supabase
--  Rode este SQL no editor SQL do Supabase (ou `supabase db push`).
--  Cria a tabela `news` + bucket de storage `news-images` + RLS.
--
--  IMPORTANTE: não duplica tabelas existentes. Se a tabela `news`
--  já existir, rode apenas o bloco de STORAGE + RLS (finais do
--  arquivo) e ignore a criação da tabela.
-- ============================================================

-- 1) Tabela de notícias ------------------------------------------------
create table if not exists public.news (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title         text not null,
  subtitle      text default '',
  content       text default '',            -- HTML do editor
  cover_image   text,
  gallery       jsonb default '[]'::jsonb,  -- array de URLs
  category      text default 'Nova Iguaçu',
  tags          jsonb default '[]'::jsonb,
  author        text default 'Redação O Laranja',
  source        text default '',
  credits       text default '',
  status        text not null default 'draft'
                check (status in ('draft','review','scheduled','published')),
  scheduled_at  timestamptz,
  seo_title     text,
  seo_description text,
  seo_slug      text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  published_at  timestamptz
);

create index if not exists news_status_idx on public.news (status);
create index if not exists news_category_idx on public.news (category);
create index if not exists news_published_at_idx on public.news (published_at desc);
create index if not exists news_updated_at_idx on public.news (updated_at desc);

-- Atualiza updated_at automaticamente a cada escrita.
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at := now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists news_set_updated_at on public.news;
create trigger news_set_updated_at
  before update on public.news
  for each row execute function public.set_updated_at();

-- 2) Row Level Security ------------------------------------------------
alter table public.news enable row level security;

-- Leitura pública apenas de notícias publicadas (alimenta o portal).
drop policy if exists "news_public_read" on public.news;
create policy "news_public_read" on public.news
  for select using (status = 'published' or auth.role() = 'authenticated');

-- Escrita (inserir/atualizar/excluir) só para autenticados.
drop policy if exists "news_authenticated_write" on public.news;
create policy "news_authenticated_write" on public.news
  for all to authenticated using (true) with check (true);

-- 4) Tabelas de PUBLICIDADE (anunciantes e banners) ------------------
-- Reaproveita o bucket `news-images` para as imagens dos banners.

create table if not exists public.ads (
  id            uuid primary key default gen_random_uuid(),
  advertiser    text not null,
  title         text not null,
  image         text,        -- URL do banner (news-images Storage ou asset local)
  href          text not null, -- link de destino
  position      text not null, -- home-central | home-sidebar | article-top | article-bottom | article-sidebar
  active        boolean not null default true,
  starts_at     timestamptz,   -- início da campanha (opcional)
  expires_at    timestamptz,   -- fim da campanha (opcional)
  impressions   bigint not null default 0,
  clicks        bigint not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists ads_position_idx on public.ads (position);
create index if not exists ads_active_idx on public.ads (active);

create or replace function public.set_updated_at_ads()
returns trigger as $$
begin
  new.updated_at := now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists ads_set_updated_at on public.ads;
create trigger ads_set_updated_at
  before update on public.ads
  for each row execute function public.set_updated_at_ads();

create table if not exists public.ad_events (
  id        uuid primary key default gen_random_uuid(),
  ad_id     uuid not null references public.ads(id) on delete cascade,
  type      text not null check (type in ('impression','click')),
  at        timestamptz not null default now()
);

create index if not exists ad_events_ad_id_idx on public.ad_events (ad_id);
create index if not exists ad_events_type_idx on public.ad_events (type);

-- Leitura pública dos anúncios ativos (alimenta o portal).
alter table public.ads enable row level security;
drop policy if exists "ads_public_read" on public.ads;
create policy "ads_public_read" on public.ads
  for select using (active = true or auth.role() = 'authenticated');

-- Escrita só para autenticados (painel).
drop policy if exists "ads_authenticated_write" on public.ads;
create policy "ads_authenticated_write" on public.ads
  for all to authenticated using (true) with check (true);

alter table public.ad_events enable row level security;
drop policy if exists "ad_events_public_insert" on public.ad_events;
create policy "ad_events_public_insert" on public.ad_events
  for insert with check (true);

drop policy if exists "ad_events_authenticated_read" on public.ad_events;
create policy "ad_events_authenticated_read" on public.ad_events
  for select to authenticated using (true);

-- 5) Storage bucket para imagens de capa e galeria --------------------
insert into storage.buckets (id, name, public)
values ('news-images', 'news-images', true)
on conflict (id) do nothing;

drop policy if exists "news_images_public_read" on storage.objects;
create policy "news_images_public_read" on storage.objects
  for select using (bucket_id = 'news-images');

-- Uploads apenas de autenticados.
drop policy if exists "news_images_authenticated_write" on storage.objects;
create policy "news_images_authenticated_write" on storage.objects
  for insert to authenticated with check (bucket_id = 'news-images');

drop policy if exists "news_images_authenticated_delete" on storage.objects;
create policy "news_images_authenticated_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'news-images');

-- 4) (Opcional) seed do admin — o usuário de login já deve existir em
--    Authentication > Users. Aqui apenas garante o papel admin.
-- insert into public.profiles (email, name, role)
-- values ('douglas288@gmail.com','Douglas','admin')
-- on conflict do nothing;
