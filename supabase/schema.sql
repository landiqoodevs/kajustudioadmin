-- Studio Cajue: database schema + Row Level Security. Run once in Supabase > SQL Editor.
-- Safe to re-run only on an empty project (it creates tables).
create extension if not exists pgcrypto;

-- 1. OWNER ALLOWLIST. Only users listed here are admins. Rows are added by YOU in the SQL editor (see SETUP.md).
create table public.owners (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.owners where user_id = auth.uid()) $$;
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- 2. TABLES
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text, image_path text,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 160),
  short_description text, description text,
  price numeric(10,2) not null check (price >= 0),
  sale_price numeric(10,2) check (sale_price is null or (sale_price >= 0 and sale_price < price)),
  status text not null default 'draft' check (status in ('draft','published','unpublished')),
  availability text not null default 'available' check (availability in ('available','sold_out')),
  collection_id uuid references public.collections(id) on delete set null,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on public.products (status, sort_order);
create index on public.products (collection_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  path text not null,                      -- path inside the 'product-images' bucket
  alt_text text not null default '',
  sort_order integer not null default 0,
  is_cover boolean not null default false,
  created_at timestamptz not null default now());
create index on public.product_images (product_id, sort_order);
create unique index one_cover_per_product on public.product_images (product_id) where is_cover;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  message text not null check (char_length(message) between 1 and 500),
  type text not null default 'general' check (type in ('sale','launch','general')),
  link_url text, link_label text,
  is_active boolean not null default false,
  starts_at timestamptz, ends_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at));

create table public.store_settings (
  id integer primary key default 1 check (id = 1),     -- exactly one row
  store_name text not null default 'Studio Cajue',
  instagram_url text, whatsapp_number text, contact_email text,
  currency text not null default 'INR' check (currency in ('INR','USD','EUR','GBP')),
  updated_at timestamptz not null default now());
insert into public.store_settings (id) values (1) on conflict do nothing;

create trigger t_products before update on public.products for each row execute function public.touch_updated_at();
create trigger t_collections before update on public.collections for each row execute function public.touch_updated_at();
create trigger t_announcements before update on public.announcements for each row execute function public.touch_updated_at();
create trigger t_settings before update on public.store_settings for each row execute function public.touch_updated_at();

-- 3. ROW LEVEL SECURITY (never disabled)
alter table public.owners enable row level security;
alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.announcements enable row level security;
alter table public.store_settings enable row level security;

-- owners: a signed-in user may only see their OWN row (used by the dashboard login check). No insert/update/delete policy = nobody can edit it via the API.
create policy owners_read_self on public.owners for select to authenticated using (user_id = auth.uid());

-- public (visitors) read ONLY published/active content
create policy products_public_read on public.products for select to anon, authenticated using (status = 'published');
create policy images_public_read on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy collections_public_read on public.collections for select to anon, authenticated using (is_published);
create policy announcements_public_read on public.announcements for select to anon, authenticated
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy settings_public_read on public.store_settings for select to anon, authenticated using (true);  -- read-only; contains only public contact info

-- owner (allowlisted) full control. is_owner() is checked on BOTH reads and writes.
create policy products_owner on public.products for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy images_owner on public.product_images for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy collections_owner on public.collections for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy announcements_owner on public.announcements for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy settings_owner_update on public.store_settings for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy settings_owner_insert on public.store_settings for insert to authenticated with check (public.is_owner());
