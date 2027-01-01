-- Öneri kalitesi: geri bildirim, yönlendirme, aksesuar, kesim ve kumaş (1 Ocak 2027)

-- ---------------------------------------------------------------------------
-- 1. Sözlük ekleri (bekleyen liste): eşofman altı, Oxford/Derby, melanj deseni
-- ---------------------------------------------------------------------------

insert into public.categories (slug, name, base_type, default_formality, default_warmth, sort_order) values
  ('sweatpants', 'Sweatpants',       'bottom', 1, 3, 25),
  ('oxfords',    'Oxfords / Brogues', 'shoes', 4, 2, 55);

alter table public.items drop constraint items_pattern_check;
alter table public.items add constraint items_pattern_check check (pattern in (
  'solid', 'heather', 'striped', 'checked', 'floral', 'dotted', 'printed'));

-- ---------------------------------------------------------------------------
-- 2. Kesim ve kumaş: isteğe bağlı etiketler (boş bırakılabilir)
-- ---------------------------------------------------------------------------

alter table public.items
  add column fit text check (fit in ('slim', 'regular', 'relaxed')),
  add column fabric text check (fabric in (
    'cotton', 'denim', 'knit', 'wool', 'linen', 'satin', 'leather', 'synthetic', 'velvet'));

-- ---------------------------------------------------------------------------
-- 3. Aksesuarlar kombine girer: bir kombinde birden fazla aksesuar olabileceği için
--    birincil anahtar yuva değil parça olur.
-- ---------------------------------------------------------------------------

alter table public.outfit_items drop constraint outfit_items_pkey;
alter table public.outfit_items add primary key (outfit_id, item_id);
alter table public.outfit_items drop constraint outfit_items_slot_check;
alter table public.outfit_items add constraint outfit_items_slot_check
  check (slot in ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'));

-- ---------------------------------------------------------------------------
-- 4. Yönlendirme: "Daha rahat", "Daha şık" … ile üretilen öneri, öncekine bağlanır.
-- ---------------------------------------------------------------------------

alter table public.recommendation_requests
  add column steer text check (steer in ('more_casual', 'more_formal', 'simpler', 'different')),
  add column parent_id uuid references public.recommendation_requests (id) on delete set null;

-- Eski imza kaldırılır; yeni parametreler varsayılanlıdır, eski uygulama sürümü de çalışır.
drop function public.create_recommendation(date, text, text, text, jsonb, jsonb);

create function public.create_recommendation(
  p_local_date date,
  p_occasion text,
  p_engine text,
  p_engine_version text,
  p_weather jsonb,
  p_outfits jsonb,
  p_steer text default null,
  p_parent_id uuid default null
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

  insert into public.recommendation_requests
    (local_date, occasion, engine, engine_version, weather, steer, parent_id)
  values
    (p_local_date, p_occasion, p_engine, p_engine_version, p_weather, p_steer, p_parent_id)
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

revoke execute on function public.create_recommendation(date, text, text, text, jsonb, jsonb, text, uuid) from public, anon;
grant execute on function public.create_recommendation(date, text, text, text, jsonb, jsonb, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Geri bildirim: "Bunu giyiyorum" ve "Beğenmedim" (+ neden)
--    Öğrenmenin ham verisi. Her tepki ayrı satırdır; kullanıcı fikrini değiştirirse
--    son satır geçerlidir, geçmiş silinmez.
-- ---------------------------------------------------------------------------

create table public.outfit_feedback (
  id uuid primary key default gen_random_uuid(),
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('wear', 'dislike', 'undo')),
  reason text check (reason in ('colors', 'weather', 'occasion', 'style', 'other')),
  created_at timestamptz not null default now(),
  constraint outfit_feedback_reason_only_for_dislike check (reason is null or kind = 'dislike')
);

create index outfit_feedback_user_idx on public.outfit_feedback (user_id, created_at desc);
create index outfit_feedback_outfit_idx on public.outfit_feedback (outfit_id);

alter table public.outfit_feedback enable row level security;

create policy "outfit_feedback: kendi geri bildirimini okur"
  on public.outfit_feedback for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "outfit_feedback: kendi kombinine geri bildirim verir"
  on public.outfit_feedback for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.outfits o
      where o.id = outfit_id and o.user_id = (select auth.uid())
    )
  );

grant select, insert on public.outfit_feedback to authenticated;

-- "Bunu giyiyorum": geri bildirimi yazar ve kombindeki parçaların son giyilme tarihini
-- günceller, tek işlemde. Tekrar engeli artık önerilenlere değil giyilenlere bakar.
create function public.mark_outfit_worn(p_outfit_id uuid, p_local_date date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.outfit_feedback (outfit_id, kind) values (p_outfit_id, 'wear');

  update public.items i
  set last_worn_at = p_local_date
  from public.outfit_items oi
  where oi.outfit_id = p_outfit_id
    and oi.item_id = i.id
    and (i.last_worn_at is null or i.last_worn_at < p_local_date);
end;
$$;

revoke execute on function public.mark_outfit_worn(uuid, date) from public, anon;
grant execute on function public.mark_outfit_worn(uuid, date) to authenticated;
