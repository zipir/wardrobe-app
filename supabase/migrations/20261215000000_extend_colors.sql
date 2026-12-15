-- Renk paletini 17 tondan 32 tona genişletir (kullanıcı geri bildirimi, 15 Aralık).
-- Uygulamadaki src/constants/wardrobe.ts ile aynı liste. Mevcut kayıtlar etkilenmez:
-- eski 17 rengin hepsi yeni listede de var.

alter table public.items drop constraint items_primary_color_check;
alter table public.items drop constraint items_secondary_color_check;

alter table public.items add constraint items_primary_color_check check (primary_color in (
    'black', 'charcoal', 'gray', 'white', 'cream', 'beige', 'taupe', 'camel',
    'brown', 'navy', 'blue', 'light_blue', 'turquoise', 'teal', 'mint', 'green',
    'emerald', 'olive', 'yellow', 'mustard', 'orange', 'terracotta', 'coral', 'red',
    'burgundy', 'powder_pink', 'pink', 'fuchsia', 'lilac', 'purple', 'gold', 'silver'));

alter table public.items add constraint items_secondary_color_check check (secondary_color in (
    'black', 'charcoal', 'gray', 'white', 'cream', 'beige', 'taupe', 'camel',
    'brown', 'navy', 'blue', 'light_blue', 'turquoise', 'teal', 'mint', 'green',
    'emerald', 'olive', 'yellow', 'mustard', 'orange', 'terracotta', 'coral', 'red',
    'burgundy', 'powder_pink', 'pink', 'fuchsia', 'lilac', 'purple', 'gold', 'silver'));
