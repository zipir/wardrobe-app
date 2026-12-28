// Stil kılavuzu: uygulamanın "moda zevki" tek bir yerde, veri olarak.
//
// Kural motoru bu tabloları kod olarak uygular. Yapay zeka aşamasında aynı tablolar
// yapay zekaya verilen talimata dönüştürülecek; böylece iki motor aynı kuralları paylaşır.
// Bir kural değişecekse burada değiştirilir ve `npm run engine:scenarios` ile sonucu ölçülür.
//
// Kaynak: kapsül gardırop ve stil danışmanlığında yaygın kabul gören temel kurallar
// (nötr zemin + vurgu rengi, açık–koyu kontrast, tek desen, deri tonu uyumu, kombin formülleri).

import type { ColorId } from '../../constants/wardrobe';

export type Occasion = 'work' | 'casual' | 'sport' | 'event' | 'dinner';

// ---------------------------------------------------------------------------
// Etkinlik → resmiyet aralığı (1 çok rahat … 5 çok resmi)
// İş ve akşam yemeği 2'den başlar: Türkiye'de ofislerin çoğu "smart casual"; şık bir kazak
// ve koyu kot işe de yemeğe de gider.
// ---------------------------------------------------------------------------

export const FORMALITY_RANGE: Record<Occasion, [number, number]> = {
  casual: [1, 3],
  sport: [1, 2],
  work: [2, 4],
  dinner: [2, 4],
  event: [4, 5],
};

/** Parça bu kadar kademeden fazla kategorisinin varsayılanından uzaksa etiket hatalı sayılır. */
export const MAX_FORMALITY_DRIFT = 1;

// ---------------------------------------------------------------------------
// Kombin formülleri: etkinlik başına kabul görmüş kalıplar. Bir kombin bu kalıplardan
// birine uyarsa bonus alır. Kalıplar yasak değil, yön gösterir.
// ---------------------------------------------------------------------------

type Formula = { top?: string[]; bottom?: string[]; dress?: string[]; shoes: string[]; outerwear?: string[] };

const SMART_TOPS = ['blouse', 'shirt', 'sweater', 'cardigan'];
const CASUAL_TOPS = ['t_shirt', 'sweater', 'sweatshirt', 'cardigan', 'shirt', 'blouse'];

export const FORMULAS: Record<Occasion, Formula[]> = {
  work: [
    { top: SMART_TOPS, bottom: ['trousers', 'skirt'], shoes: ['flats', 'heels', 'boots'] },
    { top: ['blouse', 'shirt', 'sweater'], bottom: ['jeans'], shoes: ['flats', 'boots'], outerwear: ['blazer', 'trench_coat', 'coat'] },
    { dress: ['dress', 'jumpsuit'], shoes: ['flats', 'heels', 'boots'] },
  ],
  casual: [
    { top: CASUAL_TOPS, bottom: ['jeans', 'trousers', 'skirt', 'shorts'], shoes: ['sneakers', 'boots', 'flats', 'sandals'] },
    { dress: ['dress'], shoes: ['sneakers', 'flats', 'sandals', 'boots'] },
  ],
  dinner: [
    { top: ['blouse', 'shirt', 'sweater'], bottom: ['jeans', 'trousers', 'skirt'], shoes: ['heels', 'boots', 'flats'] },
    { dress: ['dress', 'jumpsuit'], shoes: ['heels', 'boots', 'flats'] },
  ],
  event: [
    { dress: ['dress', 'jumpsuit'], shoes: ['heels', 'flats'] },
    { top: ['blouse', 'shirt'], bottom: ['trousers', 'skirt'], shoes: ['heels', 'flats'] },
  ],
  sport: [{ top: ['t_shirt', 'sweatshirt'], bottom: ['leggings', 'shorts'], shoes: ['sneakers'] }],
};

// ---------------------------------------------------------------------------
// Parça türü uyumsuzlukları: birlikte giyilmesi stil açısından hatalı sayılan ikililer.
// ---------------------------------------------------------------------------

export const CATEGORY_CLASHES: [string, string][] = [
  ['sweatshirt', 'heels'],
  ['sweatshirt', 'blazer'],
  ['sweatshirt', 'coat'],
  ['leggings', 'heels'],
  ['leggings', 'blazer'],
  ['shorts', 'boots'],
  ['shorts', 'coat'],
  ['shorts', 'blazer'],
  ['t_shirt', 'heels'],
  ['puffer', 'heels'],
  ['puffer', 'dress'],
  ['sandals', 'coat'],
  ['sandals', 'puffer'],
];

// ---------------------------------------------------------------------------
// Renk
// ---------------------------------------------------------------------------

/**
 * Kot rengi nötr sayılır: lacivert, mavi, açık mavi, siyah ve gri kot her renkle giyilir.
 * Kahverengi ve deve tüyü, ayakkabı ve dış giyimde nötr gibi davranır (deri ve yün tonları).
 */
export const DENIM_NEUTRAL: ColorId[] = ['navy', 'blue', 'light_blue', 'black', 'charcoal', 'gray'];
export const LEATHER_NEUTRAL: ColorId[] = ['brown', 'camel', 'burgundy', 'olive'];

/**
 * Renkli (nötr olmayan) iki rengin uyumu. Listede olmayan ikililer "riskli" sayılır.
 * Aynı renk ailesinden iki renk (ör. pembe + pudra) ton sür ton kabul edilir.
 */
export const GOOD_PAIRS: [ColorId, ColorId][] = [
  ['blue', 'brown'],
  ['light_blue', 'brown'],
  ['blue', 'mustard'],
  ['blue', 'orange'],
  ['blue', 'yellow'],
  ['light_blue', 'powder_pink'],
  ['light_blue', 'pink'],
  ['light_blue', 'yellow'],
  ['olive', 'burgundy'],
  ['olive', 'mustard'],
  ['olive', 'terracotta'],
  ['olive', 'brown'],
  ['olive', 'pink'],
  ['olive', 'powder_pink'],
  ['mustard', 'burgundy'],
  ['mustard', 'brown'],
  ['brown', 'burgundy'],
  ['brown', 'pink'],
  ['brown', 'powder_pink'],
  ['brown', 'turquoise'],
  ['brown', 'terracotta'],
  ['emerald', 'burgundy'],
  ['emerald', 'pink'],
  ['teal', 'terracotta'],
  ['teal', 'mustard'],
  ['burgundy', 'pink'],
  ['burgundy', 'powder_pink'],
  ['lilac', 'olive'],
  ['lilac', 'mint'],
  ['red', 'blue'],
  ['red', 'light_blue'],
  ['coral', 'turquoise'],
  ['coral', 'teal'],
  ['purple', 'mustard'],
  ['green', 'pink'],
];

/** Kabul görmüş çatışmalar: birlikte önerilmez. */
export const CLASH_PAIRS: [ColorId, ColorId][] = [
  ['red', 'pink'],
  ['red', 'fuchsia'],
  ['red', 'orange'],
  ['red', 'coral'],
  ['red', 'green'],
  ['orange', 'pink'],
  ['orange', 'fuchsia'],
  ['orange', 'purple'],
  ['purple', 'yellow'],
  ['mustard', 'pink'],
  ['mustard', 'fuchsia'],
  ['turquoise', 'green'],
  ['fuchsia', 'coral'],
  ['brown', 'purple'],
];

/**
 * Deri tonu uyumu: ayakkabı rengi alt parçayla (ya da elbiseyle) uyumlu olmalı.
 * Siyah ayakkabı soğuk ve koyu tonlarla, kahverengi tonlar sıcak tonlar ve kotla.
 */
export const SHOE_HARMONY: { shoes: ColorId[]; goodWith: ColorId[]; avoidWith: ColorId[] }[] = [
  {
    shoes: ['black', 'charcoal'],
    goodWith: ['black', 'charcoal', 'gray', 'navy', 'white', 'blue', 'light_blue', 'burgundy', 'red', 'emerald', 'pink', 'powder_pink'],
    avoidWith: ['brown', 'camel', 'taupe', 'olive', 'mustard', 'terracotta'],
  },
  {
    shoes: ['brown', 'camel', 'taupe'],
    goodWith: ['navy', 'blue', 'light_blue', 'beige', 'cream', 'camel', 'brown', 'olive', 'white', 'taupe', 'burgundy', 'mustard', 'terracotta'],
    avoidWith: ['black', 'charcoal'],
  },
];

/** Açık–koyu kontrast eşikleri (CIELAB açıklık farkı, 0–100). */
export const CONTRAST = {
  /** Bu farkın üstü belirgin kontrast: üst ile alt birbirinden ayrışır. */
  strong: 35,
  /** Bu farkın altında üst ve alt "birbirine karışır"; aynı aileden değilse cezalı. */
  flat: 12,
};

/** Puan ağırlıkları: kuralların birbirine göre önemi. */
export const WEIGHTS = {
  neutralBase: 4,
  accentColor: 7,
  goodPair: 5,
  tonal: 4,
  riskyPair: -4,
  clashPair: -18,
  extraColor: -12,
  strongContrast: 5,
  flatContrast: -6,
  shoeGood: 2,
  shoeAvoid: -7,
  extraPattern: -15,
  onePattern: 2,
  formula: 7,
  categoryClash: -25,
  formalitySpread: -8,
  newColorStory: 6,
};
