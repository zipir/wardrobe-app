-- M2a: Gardırop veri yapısı
-- Kategoriler, kıyafet parçaları ve kullanıcıya özel gizli fotoğraf deposu.
-- Güvenlik: her tabloda satır bazlı güvenlik (RLS) açık; kullanıcı yalnızca kendi
-- satırlarını görür. Yeni tablolara otomatik yetki verilmediği için yetkiler aşağıda
-- açıkça tanımlanır.

-- ---------------------------------------------------------------------------
-- Ortak: updated_at alanını otomatik güncelleyen tetikleyici
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Kategoriler
-- user_id boş olanlar herkese açık sistem kategorileridir; kullanıcı kendi
-- kategorilerini ekleyebilir. Her kategori, öneri motorunun kullandığı sabit bir
-- temel tipe bağlıdır.
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  base_type text not null check (base_type in ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory')),
  default_formality smallint not null check (default_formality between 1 and 5),
  default_warmth smallint not null check (default_warmth between 1 and 5),
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

create index categories_user_id_idx on public.categories (user_id);

alter table public.categories enable row level security;

create policy "Kategoriler: sistem ve kendi kategorilerini görür"
  on public.categories for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));

create policy "Kategoriler: kendi kategorisini ekler"
  on public.categories for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Kategoriler: kendi kategorisini günceller"
  on public.categories for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Kategoriler: kendi kategorisini siler"
  on public.categories for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.categories to authenticated;

-- Sistem kategorileri. Resmiyet: 1 = çok rahat, 5 = çok resmi.
-- Sıcaklık: 1 = çok hafif (yaz), 5 = çok sıcak tutar (kış).
insert into public.categories (name, base_type, default_formality, default_warmth, sort_order) values
  ('Tişört',          'top',       1, 2, 10),
  ('Bluz',            'top',       3, 2, 11),
  ('Gömlek',          'top',       3, 2, 12),
  ('Kazak',           'top',       2, 4, 13),
  ('Hırka',           'top',       2, 3, 14),
  ('Sweatshirt',      'top',       1, 3, 15),
  ('Pantolon',        'bottom',    3, 3, 20),
  ('Kot pantolon',    'bottom',    2, 3, 21),
  ('Etek',            'bottom',    3, 2, 22),
  ('Şort',            'bottom',    1, 1, 23),
  ('Tayt',            'bottom',    1, 2, 24),
  ('Elbise',          'dress',     3, 2, 30),
  ('Tulum',           'dress',     2, 2, 31),
  ('Ceket / Blazer',  'outerwear', 4, 3, 40),
  ('Trençkot',        'outerwear', 3, 4, 41),
  ('Kaban',           'outerwear', 3, 5, 42),
  ('Mont',            'outerwear', 2, 5, 43),
  ('Spor ayakkabı',   'shoes',     1, 3, 50),
  ('Babet / Loafer',  'shoes',     3, 2, 51),
  ('Topuklu ayakkabı','shoes',     4, 2, 52),
  ('Bot / Çizme',     'shoes',     2, 5, 53),
  ('Sandalet',        'shoes',     1, 1, 54),
  ('Çanta',           'accessory', 3, 3, 60),
  ('Şal / Atkı',      'accessory', 2, 4, 61),
  ('Kemer',           'accessory', 3, 3, 62),
  ('Takı',            'accessory', 3, 3, 63);

-- ---------------------------------------------------------------------------
-- Kıyafet parçaları
-- Renk, desen ve stil alanları kontrollü sözlükten seçilir (uygulamadaki
-- src/constants/wardrobe.ts ile aynı liste).
-- ---------------------------------------------------------------------------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null references public.categories (id),
  image_path text not null,
  image_width integer,
  image_height integer,
  primary_color text not null check (primary_color in (
    'black', 'white', 'cream', 'gray', 'navy', 'blue', 'light_blue', 'green', 'olive',
    'brown', 'beige', 'red', 'burgundy', 'pink', 'purple', 'yellow', 'orange')),
  secondary_color text check (secondary_color in (
    'black', 'white', 'cream', 'gray', 'navy', 'blue', 'light_blue', 'green', 'olive',
    'brown', 'beige', 'red', 'burgundy', 'pink', 'purple', 'yellow', 'orange')),
  pattern text not null default 'solid' check (pattern in (
    'solid', 'striped', 'checked', 'floral', 'dotted', 'printed')),
  formality smallint not null check (formality between 1 and 5),
  warmth smallint not null check (warmth between 1 and 5),
  style_tags text[] not null default '{}',
  -- Etiketleri kim belirledi: cihaz (renk çıkarımı + kullanıcı), YZ veya kullanıcı düzeltmesi.
  tag_source text not null default 'device' check (tag_source in ('device', 'ai', 'user')),
  last_worn_at date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index items_user_id_idx on public.items (user_id) where archived_at is null;
create index items_category_id_idx on public.items (category_id);

create trigger items_set_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();

alter table public.items enable row level security;

create policy "Parçalar: kendi parçalarını görür"
  on public.items for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Parçalar: kendi parçasını ekler"
  on public.items for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Parçalar: kendi parçasını günceller"
  on public.items for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Parçalar: kendi parçasını siler"
  on public.items for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.items to authenticated;

-- ---------------------------------------------------------------------------
-- Fotoğraf deposu: yalnızca arka planı temizlenmiş PNG görseller.
-- Dosya yolu: <kullanıcı kimliği>/<parça kimliği>.png
-- Kullanıcı yalnızca kendi klasörüne erişebilir.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 5242880, array['image/png']);

create policy "Gardırop deposu: kendi dosyalarını görür"
  on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Gardırop deposu: kendi klasörüne yükler"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Gardırop deposu: kendi dosyasını günceller"
  on storage.objects for update to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Gardırop deposu: kendi dosyasını siler"
  on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
