-- Cart & favorites for authenticated users. Run in Supabase SQL editor if migrations are not applied automatically.

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null,
  quantity integer not null check (quantity > 0),
  variant_id text,
  color_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists cart_items_user_product_variant_color
  on public.cart_items (
    user_id,
    product_id,
    coalesce(variant_id, ''),
    coalesce(color_id, '')
  );

alter table public.cart_items enable row level security;

create policy "Users manage own cart"
  on public.cart_items
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.user_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

alter table public.user_favorites enable row level security;

create policy "Users manage own favorites"
  on public.user_favorites
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
