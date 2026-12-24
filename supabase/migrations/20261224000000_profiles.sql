-- M3: Kullanıcı profili
-- Şimdilik yalnızca hava durumu için seçilen şehir tutulur. Kişisel veri en aza
-- indirilir: kullanıcının gerçek konumu değil, seçtiği şehrin merkezi saklanır ve
-- koordinatlar 2 ondalığa (yaklaşık 1 km) yuvarlanır.
-- Abonelik/plan bilgisi buraya bilerek eklenmedi: kullanıcının kendi satırını
-- güncelleyebildiği bir tabloda plan alanı olursa ücretli plana kendini yükseltebilir.
-- Ücretli plan geldiğinde ayrı, yalnızca sunucunun yazabildiği bir tabloda tutulacak.

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  city_name text check (char_length(city_name) between 1 and 80),
  city_region text check (char_length(city_region) between 1 and 80),
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  latitude numeric(4, 2) check (latitude between -90 and 90),
  longitude numeric(5, 2) check (longitude between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Şehir ya tümüyle seçilmiştir ya hiç seçilmemiştir; yarım kayıt olmaz.
  constraint profiles_city_complete check (
    (city_name is null) = (latitude is null)
    and (latitude is null) = (longitude is null)
  )
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles: kendi profilini okur"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: kendi profilini oluşturur"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles: kendi profilini günceller"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Silme yetkisi verilmez; profil, hesap silinince auth.users ile birlikte silinir.
grant select, insert, update on public.profiles to authenticated;
