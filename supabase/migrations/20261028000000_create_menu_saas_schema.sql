-- Multi-tenant schema for the menu-only MVP. Apply to a new Supabase project.
create extension if not exists pgcrypto;
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text, logo_url text, currency text not null default 'FCFA',
  is_published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.restaurant_members (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'manager', 'editor')),
  created_at timestamptz not null default now(), primary key (restaurant_id, user_id)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(), restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1), display_order integer not null default 0 check (display_order >= 0),
  is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (restaurant_id, name)
);
create table public.menu_items (
  id uuid primary key default gen_random_uuid(), restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null check (char_length(trim(name)) >= 2), description text, price integer not null check (price >= 0), image_url text,
  is_available boolean not null default true, display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index categories_restaurant_order_idx on public.categories(restaurant_id, display_order);
create index menu_items_restaurant_order_idx on public.menu_items(restaurant_id, display_order);
create index menu_items_public_idx on public.menu_items(restaurant_id, is_available);
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
create trigger restaurants_updated_at before update on public.restaurants for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.categories for each row execute function public.set_updated_at();
create trigger menu_items_updated_at before update on public.menu_items for each row execute function public.set_updated_at();
create or replace function public.is_restaurant_member(target_restaurant_id uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.restaurant_members where restaurant_id = target_restaurant_id and user_id = auth.uid()); $$;
alter table public.restaurants enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
create policy "Public reads published restaurants" on public.restaurants for select using (is_published or public.is_restaurant_member(id));
create policy "Members update their restaurant" on public.restaurants for update using (public.is_restaurant_member(id)) with check (public.is_restaurant_member(id));
create policy "Members read memberships" on public.restaurant_members for select using (user_id = auth.uid());
create policy "Public reads active categories" on public.categories for select using (is_active and exists (select 1 from public.restaurants r where r.id = restaurant_id and r.is_published));
create policy "Members manage categories" on public.categories for all using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id));
create policy "Public reads available items" on public.menu_items for select using (is_available and exists (select 1 from public.restaurants r where r.id = restaurant_id and r.is_published));
create policy "Members manage menu items" on public.menu_items for all using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id));
-- Owner provisioning is performed by a trusted server/admin process.;
