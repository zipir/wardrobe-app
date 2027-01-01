// Öneri motorunu örnek bir gardıropla farklı hava ve etkinliklerde çalıştırır.
// Çalıştırma: npm run engine:scenarios

import { recommend, type EngineItem, type EngineWeather, type Occasion } from '../src/features/recommend/engine';

let n = 0;
const it = (
  slug: string,
  baseType: any,
  primaryColor: any,
  f: number,
  w: number,
  extra: Partial<EngineItem> = {},
): EngineItem => ({
  id: `${slug}-${primaryColor}-${++n}`,
  slug,
  baseType,
  primaryColor,
  secondaryColor: null,
  pattern: 'solid',
  formality: f,
  warmth: w,
  ...extra,
});

const wardrobe: EngineItem[] = [
  it('t_shirt', 'top', 'white', 1, 2),
  it('t_shirt', 'top', 'black', 1, 2),
  it('blouse', 'top', 'powder_pink', 3, 2),
  it('shirt', 'top', 'light_blue', 3, 2),
  it('sweater', 'top', 'camel', 2, 4),
  it('sweater', 'top', 'burgundy', 2, 4),
  it('blouse', 'top', 'cream', 3, 2, { pattern: 'floral' }),
  it('sweatshirt', 'top', 'gray', 1, 3),
  it('jeans', 'bottom', 'blue', 2, 3),
  it('trousers', 'bottom', 'black', 3, 3),
  it('trousers', 'bottom', 'beige', 3, 3),
  it('skirt', 'bottom', 'navy', 3, 2),
  it('leggings', 'bottom', 'black', 1, 2),
  it('dress', 'dress', 'emerald', 4, 2),
  it('dress', 'dress', 'black', 4, 2),
  it('blazer', 'outerwear', 'navy', 4, 3),
  it('trench_coat', 'outerwear', 'beige', 3, 4),
  it('puffer', 'outerwear', 'black', 2, 5),
  it('sneakers', 'shoes', 'white', 1, 3),
  it('flats', 'shoes', 'black', 3, 2),
  it('heels', 'shoes', 'black', 4, 2),
  it('boots', 'shoes', 'brown', 2, 5),
];
const name: Map<string, string> = new Map(wardrobe.map((i) => [i.id, `${i.slug}:${i.primaryColor}`]));
const show = (
  label: string,
  occasion: Occasion,
  weather: EngineWeather | null,
  items = wardrobe,
  history: any[] = [],
  steer: any = null,
  avoid: string[] = [],
) => {
  const r = recommend({
    items,
    occasion,
    weather,
    history,
    today: '2026-12-25',
    steer,
    avoid,
  });
  console.log(
    `\n== ${label} | ${occasion} | T=${r.warmthTarget} rainy=${r.rainy} relaxed=${r.relaxed} missing=${r.missing}`,
  );
  for (const o of r.outfits)
    console.log(
      ` #${o.rank} ${o.score.toFixed(1)}  ${o.items.map((p) => name.get(p.itemId)).join(' + ')}   [${o.reasons}]`,
    );
  return r;
};
const winterRain = {
  highC: 9,
  lowC: 4,
  precipitationChance: 0.8,
  precipitation: 'rain',
};
const cold = {
  highC: 3,
  lowC: -2,
  precipitationChance: 0.1,
  precipitation: 'none',
};
const mild = {
  highC: 17,
  lowC: 10,
  precipitationChance: 0.1,
  precipitation: 'none',
};
const hot = {
  highC: 31,
  lowC: 22,
  precipitationChance: 0,
  precipitation: 'none',
};
for (const occ of ['work', 'casual', 'dinner', 'event', 'sport'] as Occasion[]) show('8° yağmur', occ, winterRain);
show('soğuk', 'work', cold);
show('ılık', 'work', mild);
show('ılık', 'casual', mild);
show('sıcak', 'casual', hot);
show('havasız', 'casual', null);
const r1 = show('dün aynı', 'work', winterRain);
show(
  'ertesi gün (dünkü öneriler geçmişte)',
  'work',
  winterRain,
  wardrobe,
  r1.outfits.map((o) => ({ localDate: '2026-12-24', items: o.items })),
);
show(
  'ayakkabısız',
  'work',
  winterRain,
  wardrobe.filter((i) => i.baseType !== 'shoes'),
);
show(
  'montsuz soğuk',
  'casual',
  cold,
  wardrobe.filter((i) => i.baseType !== 'outerwear'),
);
show('boş', 'casual', mild, []);
show(
  'az parça',
  'casual',
  mild,
  wardrobe.filter((i) => ['t_shirt', 'jeans', 'sneakers'].includes(i.slug!)),
);

// ---------------------------------------------------------------------------
// rules-3: aksesuar, kesim, kumaş, yönlendirme, geçmiş
// ---------------------------------------------------------------------------

const acc = [
  it('bag', 'accessory', 'black', 3, 3),
  it('bag', 'accessory', 'camel', 3, 3),
  it('belt', 'accessory', 'brown', 3, 3),
  it('scarf', 'accessory', 'burgundy', 2, 4),
  it('jewelry', 'accessory', 'gold', 3, 3),
  it('jewelry', 'accessory', 'silver', 3, 3),
];
for (const a of acc) name.set(a.id, `${a.slug}:${a.primaryColor}`);
const withAcc = [...wardrobe, ...acc];
show('aksesuarlı, 8° yağmur', 'work', winterRain, withAcc);
show('aksesuarlı, ılık', 'dinner', mild, withAcc);
show('aksesuarlı, rahat', 'sport', mild, withAcc);

const fitted = wardrobe.map((i) => {
  if (i.slug === 'sweater') return { ...i, fit: 'relaxed' as const, fabric: 'knit' as const };
  if (i.slug === 'trousers') return { ...i, fit: 'slim' as const };
  if (i.slug === 'jeans') return { ...i, fit: 'relaxed' as const, fabric: 'denim' as const };
  if (i.slug === 'blouse' && i.primaryColor === 'cream') return { ...i, fabric: 'satin' as const };
  return i;
});
show('kesim/kumaş, soğuk', 'casual', cold, fitted);
show('kesim/kumaş, ılık akşam', 'dinner', mild, fitted);

const base = show('yönlendirme öncesi', 'casual', mild);
show('Daha şık', 'casual', mild, wardrobe, [], 'more_formal');
show('Daha rahat', 'work', mild, wardrobe, [], 'more_casual');
show('Daha sade', 'casual', mild, wardrobe, [], 'simpler');
show(
  'Bambaşka',
  'casual',
  mild,
  wardrobe,
  [],
  'different',
  base.outfits.flatMap((o) => o.items.map((p) => p.itemId)),
);

const dislikedHistory = [{ localDate: '2026-12-20', items: base.outfits[0].items, disliked: true }];
show('1. kombin beğenilmedi (5 gün önce)', 'casual', mild, wardrobe, dislikedHistory);
const wornHistory = [{ localDate: '2026-12-24', items: base.outfits[0].items, worn: true }];
show('1. kombin dün giyildi', 'casual', mild, wardrobe, wornHistory);
