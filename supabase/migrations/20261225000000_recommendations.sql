-- M3: Öneriler
-- Her öneri isteği, o anki bağlamıyla (etkinlik, hava, motor sürümü) birlikte saklanır;
-- sonradan değişen veriyle geçmiş yeniden yorumlanmaz. Geri bildirim tablosu
-- (outfit_feedback) bir sonraki adımda eklenecek.

create table public.recommendation_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Kullanıcının yerel tarihi: "bugünün önerisi" bu tarihe göre bulunur.
  local_date date not null,
  occasion text not null check (occasion in ('work', 'casual', 'sport', 'event', 'dinner')),
  engine text not null check (engine in ('rules', 'hybrid')),
  engine_version text not null check (char_length(engine_version) between 1 and 40),
  -- Öneri anındaki hava özeti (sıcaklıklar, yağış olasılığı, durum kodu); yoksa null.
  weather jsonb check (weather is null or jsonb_typeof(weather) = 'object'),
  created_at timestamptz not null default now()
);

create index recommendation_requests_user_date_idx
  on public.recommendation_requests (user_id, local_date desc);

create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.recommendation_requests (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rank smallint not null check (rank between 1 and 3),
  score numeric(6, 2) not null,
  -- Kısa gerekçe kodları (örneğin neutral_base, rain_shoes); metinleri uygulamadaki çevirilerde.
  reasons text[] not null default '{}' check (cardinality(reasons) <= 6),
  created_at timestamptz not null default now(),
  unique (request_id, rank)
);

create table public.outfit_items (
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slot text not null check (slot in ('top', 'bottom', 'dress', 'outerwear', 'shoes')),
  primary key (outfit_id, slot)
);

create index outfit_items_item_idx on public.outfit_items (item_id);

alter table public.recommendation_requests enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

-- Okuma: herkes yalnızca kendi kayıtlarını görür.
create policy "recommendation_requests: kendi isteklerini okur"
  on public.recommendation_requests for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "outfits: kendi kombinlerini okur"
  on public.outfits for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "outfit_items: kendi kombin parçalarını okur"
  on public.outfit_items for select to authenticated
  using ((select auth.uid()) = user_id);

-- Yazma: yalnızca kendi adına ve yalnızca kendi kayıtlarına bağlanarak.
-- Başkasının isteğine kombin ya da başkasının parçasıyla kombin eklenemez.
create policy "recommendation_requests: kendi istegini olusturur"
  on public.recommendation_requests for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "outfits: kendi istegine kombin ekler"
  on public.outfits for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.recommendation_requests r
      where r.id = request_id and r.user_id = (select auth.uid())
    )
  );

create policy "outfit_items: kendi kombinine kendi parcasini ekler"
  on public.outfit_items for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.outfits o
      where o.id = outfit_id and o.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.items i
      where i.id = item_id and i.user_id = (select auth.uid())
    )
  );

-- Güncelleme ve silme yetkisi verilmez: öneri geçmişi değişmez bir kayıttır.
grant select, insert on public.recommendation_requests to authenticated;
grant select, insert on public.outfits to authenticated;
grant select, insert on public.outfit_items to authenticated;

-- Bir isteği ve kombinlerini tek işlemde kaydeder; yarım kayıt kalmaz.
-- security invoker: çağıran kullanıcının yetkileriyle ve yukarıdaki kurallarla çalışır.
--
-- p_outfits biçimi:
--   [{"rank": 1, "score": 82.5, "reasons": ["neutral_base"],
--     "items": [{"item_id": "...", "slot": "top"}, ...]}, ...]
create function public.create_recommendation(
  p_local_date date,
  p_occasion text,
  p_engine text,
  p_engine_version text,
  p_weather jsonb,
  p_outfits jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_request_id uuid;
  v_outfit jsonb;
  v_outfit_id uuid;
  v_item jsonb;
begin
  if jsonb_typeof(p_outfits) <> 'array' or jsonb_array_length(p_outfits) > 3 then
    raise exception 'p_outfits must be an array of at most 3 outfits';
  end if;

  insert into public.recommendation_requests (local_date, occasion, engine, engine_version, weather)
  values (p_local_date, p_occasion, p_engine, p_engine_version, p_weather)
  returning id into v_request_id;

  for v_outfit in select value from jsonb_array_elements(p_outfits) loop
    insert into public.outfits (request_id, rank, score, reasons)
    values (
      v_request_id,
      (v_outfit ->> 'rank')::smallint,
      (v_outfit ->> 'score')::numeric,
      coalesce(array(select jsonb_array_elements_text(v_outfit -> 'reasons')), '{}')
    )
    returning id into v_outfit_id;

    for v_item in select value from jsonb_array_elements(v_outfit -> 'items') loop
      insert into public.outfit_items (outfit_id, item_id, slot)
      values (v_outfit_id, (v_item ->> 'item_id')::uuid, v_item ->> 'slot');
    end loop;
  end loop;

  return v_request_id;
end;
$$;

revoke execute on function public.create_recommendation(date, text, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.create_recommendation(date, text, text, text, jsonb, jsonb) to authenticated;
